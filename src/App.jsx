import { useMemo, useState } from "react";
import { saveAs } from "file-saver";
import { PDFDocument, rgb } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// Configure PDF.js worker for text extraction
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

/**
 * Color mapping for different status types in the UI
 */
const statusColors = {
  idle: "",
  success: "#0f9d58",
  error: "#c62828",
  info: "#1c6dd0",
};

/**
 * Highlights all lines containing the specified keyword in a PDF document.
 * 
 * This function processes a PDF by:
 * 1. Loading the PDF with both pdf.js (for text extraction) and pdf-lib (for modification)
 * 2. Extracting text content from each page
 * 3. Grouping text items by line (Y-coordinate) to handle multi-word phrases
 * 4. Finding lines containing the keyword (case-insensitive)
 * 5. Drawing highlight rectangles over matching lines
 * 
 * @param {ArrayBuffer} arrayBuffer - The PDF file as an ArrayBuffer
 * @param {string} keyword - The keyword to search for (will be normalized to lowercase)
 * @returns {Promise<{pdfDoc: PDFDocument, matchCount: number}>} The modified PDF document and count of highlighted lines
 */
async function highlightPdf(arrayBuffer, keyword) {
  // Create independent Uint8Array views so pdf.js and pdf-lib do not compete for the same buffer.
  // This prevents memory conflicts when both libraries access the PDF data simultaneously.
  const pdfjsBytes = new Uint8Array(arrayBuffer);
  const pdfLibBytes = new Uint8Array(arrayBuffer.slice(0));

  const normalizedKeyword = keyword.trim().toLowerCase();
  const loadingTask = pdfjsLib.getDocument({ data: pdfjsBytes });
  const pdf = await loadingTask.promise;
  const pdfDoc = await PDFDocument.load(pdfLibBytes);

  let matchCount = 0;

  // Process each page of the PDF
  for (let pageIndex = 0; pageIndex < pdf.numPages; pageIndex += 1) {
    const [pdfPage, jsPage] = [pdfDoc.getPage(pageIndex), await pdf.getPage(pageIndex + 1)];
    const viewport = jsPage.getViewport({ scale: 1 });
    const textContent = await jsPage.getTextContent();

    const pageWidth = pdfPage.getWidth();
    const pageHeight = pdfPage.getHeight();

    /**
     * Group text items by line (Y-coordinate) to handle cases where a keyword
     * spans multiple text items on the same line. This ensures we can match
     * phrases that are split across different text elements.
     */
    const lines = new Map();

    // Process each text item and group them by line
    for (const item of textContent.items) {
      if (typeof item.str !== "string") continue;

      // Transform coordinates from PDF space to viewport space for accurate positioning
      const transform = pdfjsLib.Util.transform(viewport.transform, item.transform);
      const x = transform[4];
      const y = transform[5];
      
      // Calculate text metrics for proper line height and positioning
      const height = Math.abs(transform[3]) || item.height || 12;
      const ascent = height * 0.8;  // Typical text ascent (80% of height)
      const descent = height * 0.2;  // Typical text descent (20% of height)
      const top = y - ascent;
      const bottom = y + descent;

      // Use rounded Y-coordinate as the key to group items on the same line
      const lineKey = Math.round(y);
      const existing = lines.get(lineKey) || {
        y,
        maxHeight: 0,
        minTop: Number.POSITIVE_INFINITY,
        maxBottom: Number.NEGATIVE_INFINITY,
        texts: [],
      };

      // Accumulate text and track line boundaries
      existing.texts.push(item.str);
      if (height > existing.maxHeight) existing.maxHeight = height;
      if (top < existing.minTop) existing.minTop = top;
      if (bottom > existing.maxBottom) existing.maxBottom = bottom;
      lines.set(lineKey, existing);
    }

    // Check each line for keyword matches and highlight matching lines
    for (const { maxHeight, minTop, maxBottom, texts } of lines.values()) {
      // Join all text items on the line and check for keyword (case-insensitive)
      const lineText = texts.join(" ").toLowerCase();
      if (!lineText.includes(normalizedKeyword)) continue;

      /**
       * Calculate highlight rectangle dimensions and position.
       * Convert from viewport coordinates (top-left origin) to PDF coordinates (bottom-left origin).
       */
      const lineHeight =
        Number.isFinite(minTop) && Number.isFinite(maxBottom)
          ? Math.max(1, maxBottom - minTop)
          : maxHeight || 12;
      const centerY = Number.isFinite(minTop) && Number.isFinite(maxBottom)
        ? (minTop + maxBottom) / 2
        : maxBottom - lineHeight / 2;
      
      // Make highlight slightly taller than the text for better visibility
      const rectHeight = lineHeight * 1.2;
      const rectTop = centerY - rectHeight / 2;
      
      // Convert from top-left origin (viewport) to bottom-left origin (PDF)
      const rectY = pageHeight - (rectTop + rectHeight);

      // Draw the highlight rectangle across the full width of the page
      pdfPage.drawRectangle({
        x: 0,
        y: Math.max(0, rectY), // Ensure Y is not negative (safety check)
        width: pageWidth,
        height: rectHeight,
        borderWidth: 0,
        color: rgb(1, 0.5, 0), // Orange fill color (RGB: 255, 128, 0)
        opacity: 0.6, // Semi-transparent for better visibility
      });
      matchCount += 1;
    }
  }

  return { pdfDoc, matchCount };
}

/**
 * Main application component for PDF Keyword Highlighter.
 * 
 * Provides a UI for uploading PDFs, entering keywords, and downloading
 * highlighted PDFs with matching lines highlighted.
 */
export default function App() {
  const [file, setFile] = useState(null);
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState({ type: "idle", message: "" });
  const [isProcessing, setIsProcessing] = useState(false);

  // Memoize the file name display to avoid unnecessary recalculations
  const fileName = useMemo(() => file?.name || "Choose a PDF", [file]);

  /**
   * Handles file selection from the file input.
   * Resets status when a new file is selected.
   */
  const handleFileChange = (event) => {
    const selected = event.target.files?.[0];
    setFile(selected ?? null);
    setStatus({ type: "idle", message: "" });
  };

  /**
   * Processes the uploaded PDF, highlights matching lines, and triggers download.
   * 
   * Validates that both a file and keyword are provided before processing.
   * Shows appropriate status messages throughout the process.
   */
  const handleHighlight = async () => {
    if (!file) {
      setStatus({ type: "error", message: "Please upload a PDF first." });
      return;
    }
    if (!keyword.trim()) {
      setStatus({ type: "error", message: "Enter a keyword to highlight." });
      return;
    }

    setIsProcessing(true);
    setStatus({ type: "info", message: "Processing PDF..." });

    try {
      // Read the file as an ArrayBuffer for processing
      const buffer = await file.arrayBuffer();
      
      // Process the PDF and highlight matching lines
      const { pdfDoc, matchCount } = await highlightPdf(buffer, keyword);
      
      // Save the modified PDF to bytes
      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      
      // Generate download filename by appending "-highlighted" before the .pdf extension
      const suffix = file.name.toLowerCase().endsWith(".pdf")
        ? file.name.slice(0, -4)
        : file.name;
      const downloadName = `${suffix || "document"}-highlighted.pdf`;
      
      // Trigger browser download
      saveAs(blob, downloadName);

      // Show success message with match count
      setStatus({
        type: "success",
        message:
          matchCount > 0
            ? `Done! Highlighted ${matchCount} line${matchCount === 1 ? "" : "s"}.`
            : "Finished, but no matching lines were found.",
      });
    } catch (error) {
      console.error("Highlight failed", error);
      setStatus({ type: "error", message: "Failed to highlight PDF. Please try another file." });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="app">
      <header>
        <div>
          <p className="eyebrow">PDF Keyword Highlighter</p>
          <h1>Highlight every line containing your keyword</h1>
          <p className="lede">Upload a PDF, enter a keyword, and download the highlighted result.</p>
        </div>
      </header>

      <main className="panel">
        <div className="field">
          <label htmlFor="pdf-upload">PDF File</label>
          <div className="file-input">
            <input
              id="pdf-upload"
              type="file"
              accept="application/pdf"
              onChange={handleFileChange}
            />
            <span>{fileName}</span>
          </div>
        </div>

        <div className="field">
          <label htmlFor="keyword">Keyword</label>
          <input
            id="keyword"
            type="text"
            placeholder="Enter keyword or phrase"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>

        <button className="primary" onClick={handleHighlight} disabled={isProcessing}>
          {isProcessing ? "Highlighting..." : "Highlight and Download"}
        </button>

        {status.message && (
          <p className="status" style={{ color: statusColors[status.type] ?? "#333" }}>
            {status.message}
          </p>
        )}
      </main>

      <footer>
        <p className="hint">
          Tip: the app highlights the full horizontal line wherever the keyword appears. Case is
          ignored.
        </p>
      </footer>
    </div>
  );
}
