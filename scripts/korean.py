"""Read localized message records and 2bpp glyphs from Korean Platinum."""
from cartridge import *

if rom[12:16] != b"CPUK":
    raise ValueError("Expected Korean Platinum (CPUK)")
banks = archive("msgdata/pl_msg.narc")
fonts = archive("graphic/pl_font.narc")

def codes(bank, index):
    data = banks[bank]
    if index >= u16(data):
        raise IndexError((bank, index))
    # Gen IV message table format, offsets are in bytes, lengths in words.
    tag = (u16(data, 2) * 765 * (index + 1) & 65535) * 65537
    offset, length = [v ^ tag for v in struct.unpack_from("<II", data, 4 + 8 * index)]
    words = struct.unpack_from(f"<{length}H", data, offset)
    return [v ^ ((596947 * (index + 1) + i * 18749) & 65535) for i, v in enumerate(words)]


hangul = bytes(n for hi in range(0xb0, 0xc9) for lo in range(0xa1, 0xff)
               for n in (hi, lo)).decode("euc_kr")
chars = {0x401+i: c for i,c in enumerate(hangul)}
chars.update({0x121+i: c for i,c in enumerate("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz")})
chars.update({0x1de:" ",0x1ab:"!",0x1ac:"?",0x1ad:",",0x1ae:".",0x1af:"…",0x1b1:"/",0x1b3:"'",0x1be:"-",0x1c4:":",
              0xe000:"\n",0x25bc:"|",0x25bd:"~",0xffff:""})

def message(bank, index):
    words = iter(codes(bank,index))
    text = ""
    for c in words:
        if c == 0xfffe:
            kind, count = next(words), next(words)
            args = [next(words) for _ in range(count)]
            text += f"<{kind:x}:" + ",".join(map(str,args)) + ">"
        else:
            text += chars.get(c,f"[{c:x}]")
    return text


def extend(start, letters):
    chars.update({start+i: ch for i,ch in enumerate(letters)})

extend(1,"　")
extend(2, "".join(chr(i) for i in range(0x3041,0x3094)))
extend(85, "".join(chr(i) for i in range(0x30a1,0x30f4)))
extend(168, "０１２３４５６７８９ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ")
extend(225, "！？、。…・／「」『』（）♂♀＋－×÷＝～：；．，♠♣♥♦★◎○□△◇＠♪％")
extend(351, "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿŒœ")
extend(425, "¡¿")
chars.update({429:",",430:".",431:"…",432:"·",433:"/",434:"‘",435:"'",436:"“",437:"”",
              438:"„",439:"«",440:"»",441:"(",442:")",443:"♂",444:"♀",445:"+",446:"-",447:"*",448:"#",449:"=",
              450:"&",451:"~",452:":",453:";",466:"%",482:" ",488:"°",3426:"쌰",
              283:"←",284:"↑",285:"↓",286:"→"})
extend(3377,"ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅛㅜㅠㅡㅣ")

def dump(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf8")

def font_sheet(data, name, directory):
    end = u32(data,4)
    raw = np.frombuffer(data[16:end],np.uint8)
    pixels = (raw[:,None] >> np.arange(0,8,2) & 3).astype("uint8")
    glyphs = pixels.reshape(-1,2,2,8,8)[:,:,:,:,::-1].transpose(0,1,3,2,4).reshape(-1,16,16)
    palette = np.array([[0,0,0,0],[65,65,65,255],[197,197,197,255],[0,0,0,0]],np.uint8)
    # Keep the physical IDs so the original character advances and glyphs stay paired.
    sheet = np.zeros((108*32,16,16),np.uint8)
    sheet[1:1+len(glyphs)] = glyphs
    atlas = sheet.reshape(108,32,16,16).transpose(0,2,1,3).reshape(1728,512)
    Image.fromarray(palette[atlas]).save(directory / f"{name}.png")
    # The width table has a 32-byte preamble. Entries 511/512 give Hangul advances.
    return list(data[end+32:end+32+509])

def extract():
    dest = Path("local/ko")
    dest.mkdir(parents=True, exist_ok=True)
    records = [[message(bank,i) for i in range(u16(data))] for bank,data in enumerate(banks)]
    dump(dest/"messages.json",records)
    print(f"Extracted {sum(map(len,records))} messages from {len(records)} banks.")
    def get(b,i):
        text = records[b][i].rstrip("|").replace("<200:0>","")
        if "[" in text: raise ValueError((b,i,text))
        return text
    moves = dict(tackle=33,razor=75,scratch=10,ember=52,wing=17,spark=209,struggle=165)
    species = dict(turtwig=387,chimchar=390,starly=396,shinx=403)
    types = "Normal Fighting Flying Poison Ground Rock Bug Ghost Steel Unknown Fire Water Grass Electric Psychic Ice Dragon Dark".split()
    names = dict(name=(450,10),type=(450,12),level=(200,9),attack=(3,32),
                 defense=(3,34),speed=(3,40),accuracy=(546,6),power=(3,48),pp=(450,135),
                 move=(18,43),none=(450,6),back=(665,7),confirm=(7,5))
    labels = {k:get(*ref) for k,ref in names.items()}
    labels["hp"]=get(3,28)
    labels["party"]=get(3,6)
    table = archive("poketool/trmsg/trtbl.narc")[0]
    trainer_rows = {kind:i for i,(trainer,kind) in enumerate(struct.iter_unpack("<HH",table)) if trainer == 1}
    def line(kind):
        return get(611,trainer_rows[kind])
    strings = {
        "player":get(548,0),"route":get(428,16),"trainerClass":get(613,2),"trainerName":get(612,1),
        "challenge":line(0),"defeat":line(1),"rematch":line(17),
        "moves":{k:get(637,i) for k,i in moves.items()},
        "attacks":{k:[get(0,i*3+j) for j in (0,2)] for k,i in moves.items()},
        "species":{k:get(408,i) for k,i in species.items()},
        "types":{k:get(617,i) for i,k in enumerate(types) if k!="Unknown"},
        "labels":labels,
        "commands":[get(367,i) for i in (924,926,925,927)],
        "battle":{k:get(367,i) for k,i in dict(intro=969,send=972,go=979,win=839,
            loss=36,blackout=37,run=793,bag=593,prompt=921,strong=780,weak=779,recall=984).items()},
    }
    strings["customAttack"] = [t.replace(strings["moves"]["tackle"],"{move}") for t in strings["attacks"]["tackle"]]
    for key,i in dict(miss=12,immune=27,faint=30,recoil=279).items():
        strings["battle"][key]=[get(367,i),get(367,i+2)]
    root = Path("public/assets")
    folder = root/"platinum"
    folder.mkdir(exist_ok=True)
    manifest = json.loads((root/"manifest.json").read_text(encoding="utf8"))
    atlas = {"ids":{ch:n for n,ch in chars.items() if (289<=n<=478 or 1025<=n<=3429) and ch}}
    for key,index in [("koFont",0),("koLarge",2)]:
        atlas[key]=font_sheet(fonts[index],key,folder)
        manifest["graphics"][key]=f"platinum/{key}.png"
    for key in ["font","large"]:
        manifest["graphics"].pop(key,None)
    dump(root/"manifest.json",manifest)
    dump(Path("src/ko.json"),strings)
    Path("src/ko-font.json").write_text(json.dumps(atlas,ensure_ascii=False)+"\n",encoding="utf8")

if __name__=="__main__":
    extract()
