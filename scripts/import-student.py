"""Import the schoolboy from the local Korean cartridge using the League's sprite layout."""
from runpy import run_path
from platinum import Image, out, portrait, tr

league = run_path("scripts/import-league.py")
actor = league["actor"]
actor.__globals__["root"] = out
actor("topStudent", 0)
index = 60 * 5
art = portrait(tr[index + 4], tr[index + 1]).crop((0, 0, 80, 80))
art.save(out / "portrait.topStudent.png")
left, top, right, _ = art.getbbox()
x = (left + right) // 2 - 24
strip = art.crop((x, top - 1, x + 48, top + 31))
strip.resize((96, 64), Image.Resampling.NEAREST).save(out / "vs.leader.topStudent.png")
