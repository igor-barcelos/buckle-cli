---
name: docx
description: "Comprehensive document creation, editing, and analysis with support for tracked changes, comments, formatting preservation, and text extraction. Use when working with .docx files for reading, creating, modifying, or analyzing documents."
---

# DOCX Creation, Editing, and Analysis

A .docx file is essentially a ZIP archive containing XML files. You have different tools and workflows available for different tasks.

## Workflow Decision Tree

**Reading/Analyzing Content**
→ Use "Text extraction" or "Raw XML access" sections below

**Creating New Document**
→ Use "Creating a new Word document" workflow

**Editing Existing Document**
→ Use "Basic OOXML editing" or "Redlining workflow"

---

## Reading and Analyzing Content

### Text Extraction

To read text contents of a document, convert to markdown using pandoc:

```bash
# Convert document to markdown with tracked changes
pandoc --track-changes=all document.docx -o document.md
# Options: --track-changes=accept/reject/all
# Note: Output filename should match input filename (e.g., report.docx -> report.md)
```

### Using python-docx (Recommended for Reading)

For reliable document reading with proper structure access:

```python
from docx import Document

doc = Document("document.docx")

# Extract all text
for para in doc.paragraphs:
    print(para.text)

# Access tables
for table in doc.tables:
    for row in table.rows:
        for cell in row.cells:
            print(cell.text)

# Access images (saved in doc.part.related_parts)
for rel in doc.part.rels.values():
    if "image" in rel.reltype:
        image_data = rel.target_part.blob
        # Save or process image_data
```

**Install:** `pip install python-docx`

### Raw XML Access (Advanced)

For low-level access to comments, tracked changes, or custom XML:

```bash
# Unpack the docx (it's a ZIP file)
unzip document.docx -d unpacked/
```

**Key file structures:**
- `word/document.xml` - Main document contents
- `word/comments.xml` - Comments referenced in document.xml
- `word/media/` - Embedded images and media files
- Tracked changes use `<w:ins>` (insertions) and `<w:del>` (deletions) tags

**Warning:** Raw XML editing requires careful namespace handling. Prefer `python-docx` when possible.

---

## Creating a New Word Document

Use the `docx` package (already installed) to create Word documents.

### Step 1: Read the documentation

Read `docx-js.md` in this skill folder for detailed syntax and examples.

### Step 2: Create a script

```javascript
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import fs from "fs";

const doc = new Document({
  sections: [{
    properties: {},
    children: [
      new Paragraph({
        text: "Document Title",
        heading: HeadingLevel.HEADING_1,
      }),
      new Paragraph({
        children: [
          new TextRun("Normal text. "),
          new TextRun({ text: "Bold text.", bold: true }),
        ],
      }),
    ],
  }],
});

const buffer = await Packer.toBuffer(doc);
fs.writeFileSync("output.docx", buffer);
console.log("Document created: output.docx");
```

---

## Editing an Existing Word Document

### Basic Workflow

1. **Unpack the document:**
   ```bash
   unzip document.docx -d unpacked/
   ```

2. **Edit the XML files** in `unpacked/word/document.xml`

3. **Repack the document:**
   ```bash
   cd unpacked && zip -r ../edited.docx . && cd ..
   ```

### Using Python for Complex Edits

Read `ooxml.md` in this skill folder for the Document library API.

```python
import xml.etree.ElementTree as ET

# Parse document.xml
tree = ET.parse('unpacked/word/document.xml')
root = tree.getroot()

# Define namespace
ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}

# Find and modify text
for t in root.findall('.//w:t', ns):
    if 'old text' in t.text:
        t.text = t.text.replace('old text', 'new text')

tree.write('unpacked/word/document.xml', xml_declaration=True, encoding='UTF-8')
```

---

## Redlining Workflow (Tracked Changes)

For professional document review with tracked changes:

### Principle: Minimal, Precise Edits

Only mark text that actually changes. Break replacements into:
`[unchanged text] + [deletion] + [insertion] + [unchanged text]`

### Workflow

1. **Get markdown representation:**
   ```bash
   pandoc --track-changes=all document.docx -o current.md
   ```

2. **Identify changes needed** by reviewing the markdown

3. **Unpack and edit:**
   ```bash
   unzip document.docx -d unpacked/
   ```

4. **Implement tracked changes in XML:**
   ```xml
   <!-- Deletion -->
   <w:del w:author="Author" w:date="2024-01-01T00:00:00Z">
     <w:r><w:delText>deleted text</w:delText></w:r>
   </w:del>

   <!-- Insertion -->
   <w:ins w:author="Author" w:date="2024-01-01T00:00:00Z">
     <w:r><w:t>inserted text</w:t></w:r>
   </w:ins>
   ```

5. **Repack:**
   ```bash
   cd unpacked && zip -r ../reviewed.docx . && cd ..
   ```

6. **Verify:**
   ```bash
   pandoc --track-changes=all reviewed.docx -o verification.md
   ```

---

## Common Elements Reference

### Headings
```javascript
new Paragraph({
  text: "Heading",
  heading: HeadingLevel.HEADING_1, // HEADING_2, HEADING_3
})
```

### Bold/Italic
```javascript
new TextRun({ text: "Bold", bold: true })
new TextRun({ text: "Italic", italics: true })
```

### Bullet Lists
```javascript
new Paragraph({
  text: "Item",
  bullet: { level: 0 },
})
```

### Tables
```javascript
import { Table, TableRow, TableCell } from "docx";

new Table({
  rows: [
    new TableRow({
      children: [
        new TableCell({ children: [new Paragraph("Cell 1")] }),
        new TableCell({ children: [new Paragraph("Cell 2")] }),
      ],
    }),
  ],
})
```

---

## Dependencies

- `docx` (npm): For creating new documents with JavaScript (installed)
- `python-docx` (pip): For reading/editing documents with Python (`pip install python-docx`)
- `pandoc`: For markdown conversion (`apt-get install pandoc` or `choco install pandoc`)
- `unzip`/`zip`: For raw XML access (fallback only)

---

## Notes

- Always use `.mjs` extension for ES modules
- Use contextual, descriptive filenames (e.g., `structural-analysis.docx`)
- For tracked changes, preserve original RSIDs for unchanged text
