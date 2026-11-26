"""Generate WonderTech PNG favicons and OG social image from brand geometry."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "assets" / "brand"
PNG_DIR = BRAND / "png"
OG_PATH = ROOT / "assets" / "images" / "og-wondertech-solutions.png"

MIDNIGHT = (8, 13, 25, 255)
NAVY = (17, 27, 46, 255)
BLUE = (37, 99, 235, 255)
CYAN = (56, 189, 248, 255)
VIOLET = (139, 92, 246, 255)
WHITE = (255, 255, 255, 255)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def load_font(size: int, bold: bool = True):
    candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
        r"C:\Windows\Fonts\calibrib.ttf" if bold else r"C:\Windows\Fonts\calibri.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def draw_symbol(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], *, dark_bg: bool = True):
    """Draw the WonderTech geometric W mark inside box (x0,y0,x1,y1)."""
    x0, y0, x1, y1 = box
    s = min(x1 - x0, y1 - y0)

    pad = max(1, int(s * 0.08))
    rx = max(4, int(s * 0.24))
    frame = [x0 + pad, y0 + pad, x1 - pad - 1, y1 - pad - 1]
    fill = NAVY if dark_bg else WHITE
    draw.rounded_rectangle(frame, radius=rx, fill=fill)

    # Single clean frame stroke (blue -> reads as premium tech rim)
    stroke = max(2, int(s * 0.045))
    draw.rounded_rectangle(frame, radius=rx, outline=BLUE, width=stroke)

    fx0, fy0, fx1, fy1 = frame
    fw, fh = fx1 - fx0, fy1 - fy0

    def p(nx, ny):
        return (fx0 + fw * nx, fy0 + fh * ny)

    # Upright geometric W: top-left -> bottom-left -> centre peak -> bottom-right -> top-right
    left_top = p(0.18, 0.24)
    left_bottom = p(0.32, 0.76)
    center_peak = p(0.50, 0.38)
    right_bottom = p(0.68, 0.76)
    right_top = p(0.82, 0.24)

    line_w = max(2, int(s * 0.08))
    stroke_color = WHITE if dark_bg else MIDNIGHT
    draw.line(
        [left_top, left_bottom, center_peak, right_bottom, right_top],
        fill=stroke_color,
        width=line_w,
        joint="curve",
    )

    r_joint = max(1, line_w // 2)
    for pt in (left_top, left_bottom, center_peak, right_bottom, right_top):
        draw.ellipse(
            [pt[0] - r_joint, pt[1] - r_joint, pt[0] + r_joint, pt[1] + r_joint],
            fill=stroke_color,
        )

    # Terminal accent nodes
    pr = max(2, int(s * 0.048))
    for pt, color in ((left_top, BLUE), (right_top, VIOLET)):
        draw.ellipse([pt[0] - pr, pt[1] - pr, pt[0] + pr, pt[1] + pr], fill=color)

    # Centre intelligence node
    nr = max(3, int(s * 0.065))
    node_color = CYAN if dark_bg else BLUE
    draw.ellipse(
        [center_peak[0] - nr, center_peak[1] - nr, center_peak[0] + nr, center_peak[1] + nr],
        fill=node_color,
    )


def make_favicon(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    margin = max(1, size // 32)
    draw.rounded_rectangle(
        [margin, margin, size - margin - 1, size - margin - 1],
        radius=max(4, size // 4),
        fill=MIDNIGHT,
    )
    draw_symbol(draw, (0, 0, size, size), dark_bg=True)
    return img


def make_og() -> Image.Image:
    W, H = 1200, 630
    img = Image.new("RGBA", (W, H), MIDNIGHT)
    draw = ImageDraw.Draw(img)

    # Premium dark gradient
    for y in range(H):
        t = y / H
        color = lerp(MIDNIGHT, NAVY, t * 0.85)
        draw.line([(0, y), (W, y)], fill=color)

    # Ambient orbs
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.ellipse([-80, -60, 420, 380], fill=(37, 99, 235, 65))
    od.ellipse([800, 140, 1320, 680], fill=(139, 92, 246, 55))
    od.ellipse([540, 320, 960, 740], fill=(56, 189, 248, 35))
    overlay = overlay.filter(ImageFilter.GaussianBlur(60))
    img = Image.alpha_composite(img, overlay)

    # Subtle tech grid
    grid = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    for x in range(0, W, 48):
        gd.line([(x, 0), (x, H)], fill=(167, 178, 197, 16))
    for y in range(0, H, 48):
        gd.line([(0, y), (W, y)], fill=(167, 178, 197, 16))
    img = Image.alpha_composite(img, grid)

    # Subtle architectural node constellation on the right side (properly alpha-composited)
    accent = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ad = ImageDraw.Draw(accent)
    cx, cy = 980, 315
    for radius, alpha in ((110, 45), (175, 28), (240, 18)):
        ad.ellipse(
            [cx - radius, cy - radius, cx + radius, cy + radius],
            outline=(56, 189, 248, alpha),
            width=2,
        )
    nodes = [(870, 210), (1085, 190), (1120, 360), (920, 445), (980, 315)]
    ad.line([nodes[0], nodes[4], nodes[1]], fill=(56, 189, 248, 60), width=2)
    ad.line([nodes[3], nodes[4], nodes[2]], fill=(139, 92, 246, 60), width=2)
    for idx, (nx, ny) in enumerate(nodes):
        r = 7 if idx == 4 else 5
        col = (56, 189, 248, 210) if idx in (0, 4) else (139, 92, 246, 190)
        ad.ellipse([nx - r, ny - r, nx + r, ny + r], fill=col)
    img = Image.alpha_composite(img, accent)

    draw = ImageDraw.Draw(img)

    # Logo symbol
    symbol_size = 120
    sx, sy = 96, 155
    draw_symbol(draw, (sx, sy, sx + symbol_size, sy + symbol_size), dark_bg=True)

    # Wordmark
    font_main = load_font(56, bold=True)
    font_sub = load_font(22, bold=False)
    font_statement = load_font(30, bold=True)

    tx = sx + symbol_size + 28
    draw.text((tx, sy + 20), "WONDERTECH", font=font_main, fill=WHITE)
    draw.text((tx, sy + 86), "SOLUTIONS", font=font_sub, fill=CYAN)

    # Brand statement
    statement = "ENGINEERING INTELLIGENT DIGITAL SOLUTIONS."
    draw.text((96, 345), statement, font=font_statement, fill=WHITE)

    # Accent underline
    draw.rounded_rectangle([96, 400, 290, 406], radius=3, fill=CYAN)

    # Supporting line
    font_small = load_font(20, bold=False)
    draw.text(
        (96, 434),
        "Software Engineering  ·  Artificial Intelligence  ·  Automation  ·  Data",
        font=font_small,
        fill=(167, 178, 197, 255),
    )

    # Origin line
    font_meta = load_font(16, bold=False)
    draw.text(
        (96, 515),
        "GHANA  ·  SERVING BUSINESSES GLOBALLY",
        font=font_meta,
        fill=(123, 135, 156, 255),
    )

    return img.convert("RGB")


def main():
    PNG_DIR.mkdir(parents=True, exist_ok=True)
    OG_PATH.parent.mkdir(parents=True, exist_ok=True)

    sizes = {
        "favicon-32.png": 32,
        "favicon-180.png": 180,
        "favicon-512.png": 512,
    }
    for name, size in sizes.items():
        out = PNG_DIR / name
        make_favicon(size).save(out, "PNG", optimize=True)
        print("wrote", out, out.stat().st_size)

    make_favicon(180).save(BRAND / "apple-touch-icon.png", "PNG", optimize=True)
    make_favicon(32).save(BRAND / "favicon-32x32.png", "PNG", optimize=True)
    make_favicon(512).save(BRAND / "android-chrome-512x512.png", "PNG", optimize=True)

    og = make_og()
    og.save(OG_PATH, "PNG", optimize=True)
    print("wrote", OG_PATH, OG_PATH.stat().st_size, og.size)


if __name__ == "__main__":
    main()
