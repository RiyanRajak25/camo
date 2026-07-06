from PIL import Image
import os

img_path = r'C:\Users\aasut\.gemini\antigravity\brain\48ded39e-7165-4f95-8428-7ed9452c8036\media__1776258739089.png'
out_dir = r'C:\Users\aasut\OneDrive\Desktop\campusmobility-main\public'

img = Image.open(img_path).convert("RGBA")

def extract(name, cx, cy, w, h):
    # Width 1024, Height 585
    left = cx - w // 2
    top = cy - h // 2
    right = cx + w // 2
    bottom = cy + h // 2 - 5 # Tighter bottom to skip text labels
    
    cropped = img.crop((left, top, right, bottom))
    data = cropped.getdata()
    
    new_data = []
    for item in data:
        r, g, b, a = item
        # If dark greyish background -> Transparent
        if r < 62 and g < 62 and b < 62:
            new_data.append((0, 0, 0, 0))
        else:
            new_data.append(item)
            
    cropped.putdata(new_data)
    cropped.save(os.path.join(out_dir, f"icon_{name}.png"))

# Bottom row targets (1024x585)
configs = [
    ("economy", 155, 435, 160, 110),
    ("auto", 400, 435, 140, 110),
    ("cab", 640, 435, 140, 110),
    ("premium", 870, 435, 160, 110)
]

for name, cx, cy, w, h in configs:
    extract(name, cx, cy, w, h)

print("Icons extracted (no labels) with transparency!")
