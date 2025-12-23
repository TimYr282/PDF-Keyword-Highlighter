# PDF Keyword Highlighter

A modern web application that allows you to upload a PDF file, search for keywords, and automatically highlight all lines containing those keywords. The highlighted PDF is then downloaded for your use.

## Features

- 📄 **PDF Upload**: Simple drag-and-drop or file selection interface
- 🔍 **Keyword Search**: Case-insensitive keyword matching
- ✨ **Line Highlighting**: Automatically highlights entire lines containing the keyword
- 💾 **Download**: Instantly download the highlighted PDF
- 🎨 **Modern UI**: Clean, responsive design with smooth animations
- ⚡ **Fast Processing**: Efficient PDF processing using pdf.js and pdf-lib

## How It Works

1. **Upload a PDF**: Click "Choose file" and select your PDF document
2. **Enter Keyword**: Type the keyword or phrase you want to find
3. **Highlight**: Click "Highlight and Download" to process the PDF
4. **Download**: The highlighted PDF will automatically download

The application searches through all pages of the PDF, finds lines containing your keyword (case-insensitive), and highlights those entire lines with an orange overlay. The result is saved as a new PDF file with `-highlighted` appended to the filename.

## Technical Details

### Architecture

- **Frontend Framework**: React 19 with functional components and hooks
- **Build Tool**: Vite 7 for fast development and optimized builds
- **PDF Processing**:
  - `pdfjs-dist`: For reading and extracting text content from PDFs
  - `pdf-lib`: For creating and modifying PDF documents
- **File Handling**: `file-saver` for downloading the processed PDF

### Key Implementation Details

- **Text Extraction**: Uses pdf.js to extract text content and coordinates from each page
- **Line Grouping**: Groups text items by their Y-coordinate to handle multi-word phrases across text items
- **Coordinate Conversion**: Converts between pdf.js viewport coordinates (top-left origin) and pdf-lib coordinates (bottom-left origin)
- **Highlighting**: Draws semi-transparent orange rectangles over matching lines
- **Memory Management**: Creates independent buffer views to prevent conflicts between pdf.js and pdf-lib

## Installation

### Prerequisites

- Node.js (v16 or higher recommended)
- npm or yarn

### Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd PDF-Keyword-Highlighter
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:5173`

## Build for Production

To create an optimized production build:

```bash
npm run build
```

The built files will be in the `dist/` directory. You can preview the production build with:

```bash
npm run preview
```

## Project Structure

```
PDF Keyword Highlighter/
├── src/
│   ├── App.jsx          # Main application component
│   ├── main.jsx         # React entry point
│   └── styles.css       # Application styles
├── dist/                # Production build output
├── index.html           # HTML template
├── vite.config.js       # Vite configuration
├── package.json         # Dependencies and scripts
└── README.md           # This file
```

## Usage Notes

- **Case Sensitivity**: Keyword matching is case-insensitive
- **Line Highlighting**: The entire horizontal line containing the keyword is highlighted, not just the keyword itself
- **Multi-word Phrases**: The app correctly handles keywords that span multiple text items on the same line
- **File Size**: Large PDF files may take longer to process
- **Browser Compatibility**: Works in modern browsers that support ES6+ and Web Workers

## Dependencies

### Production Dependencies

- `react` (^19.2.1): UI framework
- `react-dom` (^19.2.1): React DOM rendering
- `pdfjs-dist` (^5.4.449): PDF.js library for PDF parsing
- `pdf-lib` (^1.17.1): PDF creation and manipulation
- `file-saver` (^2.0.5): File download functionality

### Development Dependencies

- `vite` (^7.2.7): Build tool and dev server
- `@vitejs/plugin-react` (^5.1.2): Vite plugin for React

## License

ISC

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Known Limitations

- Highlighting is done at the line level, not word level
- Complex PDF layouts with rotated or non-standard text may have alignment issues
- Very large PDFs (>100MB) may cause performance issues
- Scanned PDFs (image-based) are not supported as they don't contain extractable text

## Future Enhancements

Potential improvements for future versions:

- Multiple keyword support
- Custom highlight colors
- Word-level highlighting option
- Batch processing of multiple PDFs
- Preview of highlighted PDF before download
- Support for regex patterns
- Export to different formats

