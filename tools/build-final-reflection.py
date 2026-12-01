"""Build the exact two-page Final V2 reflection with installed Times New Roman."""
from pathlib import Path
import json
import os
import re
from html import escape

from reportlab import rl_config
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import SimpleDocTemplate, Paragraph, PageBreak
from pypdf import PdfReader
import pypdfium2 as pdfium

# Keep generated review artifacts stable between CI runs.
rl_config.invariant = True
root = Path(__file__).resolve().parents[1]
source = json.loads((root / "docs/SlotDrop_Final_Reflection.source.json").read_text(encoding="utf-8"))
font_dir = (Path(os.environ["SLOTDROP_REFLECTION_FONT_DIR"])
            if os.environ.get("SLOTDROP_REFLECTION_FONT_DIR")
            else Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts")
if not all((font_dir / name).is_file() for name in ("times.ttf", "timesbd.ttf")):
    raise SystemExit("Install genuine Times New Roman regular/bold fonts or set "
                     "SLOTDROP_REFLECTION_FONT_DIR to their directory. No substitute is used.")
pdfmetrics.registerFont(TTFont("ReflectionTimes", str(font_dir / "times.ttf")))
pdfmetrics.registerFont(TTFont("ReflectionTimesBold", str(font_dir / "timesbd.ttf")))
assert source["fontSize"] == 10 and source["lineSpacing"] == 1
assert len(source["pages"]) == 2
closing = source["pages"][-1][-1]
assert isinstance(closing, str) and "decision" in closing.lower()
assert "10%" in closing and "27 of 64" in closing, "End with the numerical pilot decision required by V2."
out = root / "docs/SlotDrop_Final_Reflection.pdf"
evidence = root / "docs/evidence"
evidence.mkdir(exist_ok=True)
body = ParagraphStyle("body", fontName="ReflectionTimes", fontSize=10, leading=10,
                      spaceAfter=7, alignment=TA_JUSTIFY, allowWidows=0, allowOrphans=0)
title = ParagraphStyle("title", parent=body, fontName="ReflectionTimesBold",
                       alignment=TA_CENTER, spaceAfter=7)
subtitle = ParagraphStyle("subtitle", parent=body, alignment=TA_CENTER, spaceAfter=14)
heading = ParagraphStyle("heading", parent=body, fontName="ReflectionTimesBold",
                         alignment=0, spaceBefore=5, spaceAfter=4, keepWithNext=True)

def footer(canvas, document):
    canvas.saveState()
    canvas.setFont("ReflectionTimes", 10)
    canvas.drawString(54, 34, "SlotDrop, Group 1")
    canvas.drawRightString(A4[0] - 54, 34, str(document.page))
    canvas.restoreState()

story = []
for index, paragraphs in enumerate(source["pages"]):
    if index:
        story.append(PageBreak())
    else:
        story.extend([Paragraph(escape(source["title"]), title),
                      Paragraph(escape(source["subtitle"]), subtitle)])
    for item in paragraphs:
        if isinstance(item, dict):
            story.append(Paragraph(escape(item["heading"]), heading))
        else:
            story.append(Paragraph(escape(item), body))
SimpleDocTemplate(str(out), pagesize=A4, leftMargin=54, rightMargin=54,
                  topMargin=48, bottomMargin=50,
                  title=source["title"], author="SlotDrop Group 1").build(
                      story, onFirstPage=footer, onLaterPages=footer)
reader = PdfReader(str(out))
assert len(reader.pages) == 2, f"Expected exactly 2 pages, got {len(reader.pages)}"
fonts = set()
sizes = set()
for page in reader.pages:
    for font in page["/Resources"]["/Font"].get_object().values():
        fonts.add(str(font.get_object().get("/BaseFont")))
    def visit(text, cm, tm, font, size):
        if text.strip():
            sizes.add(float(size))
    page.extract_text(visitor_text=visit)
assert sizes == {10.0}, sizes
assert any("TimesNewRoman" in font for font in fonts), fonts
text = "\n".join(page.extract_text() for page in reader.pages)
assert "27 of 64 released seats" in text
rendered = pdfium.PdfDocument(str(out))
for index in range(len(rendered)):
    page = rendered[index]
    bitmap = page.render(scale=1.5)
    bitmap.to_pil().save(evidence / f"reflection-v2-page-{index + 1}.png")
    bitmap.close()
    page.close()
rendered.close()
layout = {"pageCount": len(reader.pages), "pageSize": "A4",
          "fontFamily": "Times New Roman", "fontSizes": sorted(sizes),
          "fonts": sorted(fonts), "bodyLeadingPoints": 10, "lineSpacing": 1,
          "wordCount": len(re.findall(r"\S+", " ".join(
              item["heading"] if isinstance(item, dict) else item
              for page in source["pages"] for item in page))),
          "pdfBytes": out.stat().st_size, "visualInspection": "Required after rendering"}
(evidence / "reflection-v2-layout.json").write_text(json.dumps(layout, indent=2) + "\n", encoding="utf-8")
print(json.dumps(layout, indent=2))
