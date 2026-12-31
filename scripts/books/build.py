#!/usr/bin/env python3
"""Books for the in-app reader (Learn → Books and poems): public-domain texts → public/books/<id>.json and <id>.jpg.

The website serves them (/The-system/books/…); the app downloads a book the first time you open it and keeps it.

Sources
- Standard Ebooks (github.com/standardebooks/<repo>): carefully proofread editions of public-domain books, their own
  work dedicated to the public domain (CC0). Covers are public-domain paintings (credited from each colophon).
- Project Gutenberg texts through the GITenberg mirror on GitHub, for Kafka: David Wyllie's English translations
  (the translator lets anyone re-use them under the Project Gutenberg License; the notice goes with the text) and
  the German original of Die Verwandlung (public domain).
- Our own: the plain English version of the Tao Te Ching (plain/taoteching.txt says how it's made).
- The Bible: the World English Bible (modern English, dedicated to the public domain), from TehShrike/world-english-bible
  on GitHub, word for word (a changed text may not carry that name). The 66 books, 1,189 chapters.
- The Quran: Marmaduke Pickthall's translation (1930; he died in 1936), from Project Gutenberg's "Three Translations of
  The Koran", which was proofread against the printed book. Word for word; only the quotation marks are typographic.
Only books whose author and translator died 70+ years ago, so they're free in the EU too, not just in the US.

Run: python3 scripts/books/build.py [id …]   (clones what's missing into $BOOKS_CACHE, default /tmp/se)
Format (version 1): { v, id, title, author, by, lang, src, url, cover, notice?, words,
  ch: [{ t (title), s? (subtitle), c? ([part, book] it sits in), w (words), b: [blocks] }] }
A block is a paragraph string (only <i>…</i> and a speaker's <b>…</b> inside), or { h } a heading, { v: [lines] } verse, { q } a quote,
{ br: 1 } a break between sections, { n } a small note. { v, f: 1 } = verse against the left edge (the plain Tao Te Ching).
Holy books: <v>12</v> a verse number inside a text, { a, n } a verse of its own with its number beside it (the Quran),
{ m } a centred line ({ m, s: 1 } a small one: a psalm's heading), and books: [{ t, at, n, o }] in the index = the books of
the Bible (title, first chapter, how many, 1 = Old Testament, 2 = New) for the contents.
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import xml.etree.ElementTree as ET

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "books")
CACHE = os.environ.get("BOOKS_CACHE", "/tmp/se")
EPUB_TYPE = "{http://www.idpf.org/2007/ops}type"
H = {"h1", "h2", "h3", "h4", "h5", "h6"}
ITALIC = {"i", "em", "cite", "dfn"}
POEM = {"z3998:poem", "z3998:verse", "z3998:song", "z3998:hymn", "z3998:lyrics"}
SKIP_FILES = {"titlepage", "imprint", "colophon", "uncopyright", "endnotes", "loi", "halftitlepage", "maps", "frontispiece", "glossary"}

CHUNK_WORDS = 60000
SE = "standardebooks/"
GT = "GITenberg/"
WYLLIE = ("This eBook is for the use of anyone anywhere at no cost and with almost no restrictions whatsoever. You may "
          "copy it, give it away or re-use it under the terms of the Project Gutenberg License online at www.gutenberg.org/license. "
          "Translated by David Wyllie, copyright © {year} David Wyllie.")

BOOKS = [
    dict(id="meditations", repo=SE + "marcus-aurelius_meditations_george-long", title="Meditations", author="Marcus Aurelius", by="George Long"),
    dict(id="enchiridion", repo=SE + "epictetus_short-works_george-long", title="The Enchiridion", author="Epictetus", by="George Long", files=["the-enchiridion"]),
    dict(id="shortness", repo=SE + "seneca_dialogues_aubrey-stewart", title="On the Shortness of Life", author="Seneca", by="Aubrey Stewart", files=["on-the-shortness-of-life"]),
    dict(id="taoteching", repo=SE + "laozi_tao-te-ching_james-legge", title="Tao Te Ching", author="Laozi", by="James Legge", files=["tao-te-ching"]),
    # The same 81 chapters in plain English: its own files, one book in the app (game/books.js EDITIONS).
    dict(id="taoteching-plain", own="plain/taoteching.txt", title="Tao Te Ching", author="Laozi", by="Claude", parts=[("Part I", 1, 37), ("Part II", 38, 81)]),
    dict(id="socrates", repo=SE + "plato_dialogues_benjamin-jowett", title="The Last Days of Socrates", author="Plato", by="Benjamin Jowett",
         files=["euthyphro", "apology", "crito", "phaedo"], skip_sections=r"-introduction$"),
    dict(id="zarathustra", repo=SE + "friedrich-nietzsche_thus-spake-zarathustra_thomas-common", title="Thus Spake Zarathustra", author="Friedrich Nietzsche", by="Thomas Common",
         skip_files=r"^(introduction|appendix|notes)"),
    dict(id="walden", repo=SE + "henry-david-thoreau_walden", title="Walden", author="Henry David Thoreau"),
    dict(id="selfreliance", repo=SE + "ralph-waldo-emerson_essays", title="Self-Reliance", author="Ralph Waldo Emerson", files=["self-reliance"]),
    dict(id="confession", repo=SE + "leo-tolstoy_a-confession_aylmer-maude", title="A Confession", author="Leo Tolstoy", by="Aylmer Maude", skip_files=r"^afterword"),
    dict(id="ivan", repo=SE + "leo-tolstoy_short-fiction_various-translators", title="The Death of Ivan Ilyich", author="Leo Tolstoy", by=None, files=["the-death-of-ivan-ilyitch"]),
    dict(id="bookoftea", repo=SE + "okakura-kakuzo_the-book-of-tea", title="The Book of Tea", author="Okakura Kakuzō"),
    dict(id="callwild", repo=SE + "jack-london_the-call-of-the-wild", title="The Call of the Wild", author="Jack London"),
    dict(id="jekyll", repo=SE + "robert-louis-stevenson_the-strange-case-of-dr-jekyll-and-mr-hyde", title="Strange Case of Dr Jekyll and Mr Hyde", author="Robert Louis Stevenson"),
    dict(id="dorian", repo=SE + "oscar-wilde_the-picture-of-dorian-gray", title="The Picture of Dorian Gray", author="Oscar Wilde"),
    dict(id="frankenstein", repo=SE + "mary-shelley_frankenstein", title="Frankenstein", author="Mary Shelley", skip_files=r"^introduction"),
    dict(id="montecristo", repo=SE + "alexandre-dumas_the-count-of-monte-cristo_chapman-and-hall", title="The Count of Monte Cristo", author="Alexandre Dumas", by=None),
    dict(id="alps", repo=SE + "edward-whymper_scrambles-amongst-the-alps-in-the-years-1860-69", title="Scrambles Amongst the Alps", author="Edward Whymper", skip_files=r"^(appendix|preface-2)"),
    dict(id="bartleby", repo=SE + "herman-melville_short-fiction", title="Bartleby, the Scrivener", author="Herman Melville", files=["bartleby"]),
    dict(id="underground", repo=SE + "fyodor-dostoevsky_notes-from-underground_constance-garnett", title="Notes from Underground", author="Fyodor Dostoevsky", by="Constance Garnett"),
    dict(id="crime", repo=SE + "fyodor-dostoevsky_crime-and-punishment_constance-garnett", title="Crime and Punishment", author="Fyodor Dostoevsky", by="Constance Garnett"),
    dict(id="karamazov", repo=SE + "fyodor-dostoevsky_the-brothers-karamazov_constance-garnett", title="The Brothers Karamazov", author="Fyodor Dostoevsky", by="Constance Garnett"),
    dict(id="metamorphosis", repo=GT + "Metamorphosis_5200", txt="5200.txt", enc="ascii", title="Metamorphosis", author="Franz Kafka", by="David Wyllie",
         chapter=r"^(I|II|III)$", notice=WYLLIE.format(year=2002), pg=5200),
    dict(id="trial", repo=GT + "The-Trial_7849", txt="7849-8.txt", enc="latin-1", title="The Trial", author="Franz Kafka", by="David Wyllie",
         chapter=r"^Chapter (One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten)$", subtitle_line=True, notice=WYLLIE.format(year=2003), pg=7849),
    dict(id="metamorphosis-de", repo=GT + "Die-Verwandlung_22367", txt="22367-8.txt", enc="latin-1", title="Die Verwandlung", author="Franz Kafka", lang="de",
         chapter=r"^(I|II|III)\.$", pg=22367),
    # Dec 28 (Edward: "more books… some books aren't able to read right now, like White Nights… I really like many
    # of these books because they're short"): mostly short ones. Garnett died in 1946, the rest earlier.
    dict(id="whitenights", repo=GT + "White-Nights-and-Other-StoriesThe-Novels-of-Fyodor-Dostoevsky-Volume-X_36034", txt="36034.txt", enc="ascii",
         title="White Nights", author="Fyodor Dostoevsky", by="Constance Garnett", start=r"^WHITE NIGHTS$", stop=r"^\s+NOTES FROM UNDERGROUND",
         chapter=r"^(FIRST NIGHT|SECOND NIGHT|THIRD NIGHT|FOURTH NIGHT|MORNING)$", title_case=True, pg=36034),
    dict(id="ridiculous", repo=GT + "Short-Stories_40745", txt="40745.txt", enc="ascii", title="The Dream of a Ridiculous Man", author="Fyodor Dostoevsky",
         by="Constance Garnett", start=r"^THE DREAM OF A RIDICULOUS MAN$", chapter=r"^(I|II|III|IV|V)$", pg=40745),
    dict(id="howmuchland", repo=SE + "leo-tolstoy_short-fiction_various-translators", title="How Much Land Does a Man Need?", author="Leo Tolstoy",
         by="Louise and Aylmer Maude", files=["how-much-land-does-a-man-need"]),
    dict(id="chekhov", repo=SE + "anton-chekhov_short-fiction_constance-garnett", title="The Bet and Other Stories", author="Anton Chekhov", by="Constance Garnett",
         files=["the-bet", "misery", "vanka", "the-student", "gooseberries", "the-lady-with-the-dog"], order=True),
    dict(id="prophet", repo=SE + "kahlil-gibran_the-prophet", title="The Prophet", author="Kahlil Gibran", file_titles=True, skip_files=r"^epigraph"),
    dict(id="symposium", repo=SE + "plato_dialogues_benjamin-jowett", title="Symposium", author="Plato", by="Benjamin Jowett", files=["symposium"],
         skip_sections=r"-introduction$"),
    dict(id="candide", repo=SE + "voltaire_candide_the-modern-library", title="Candide", author="Voltaire", by=None, skip_files=r"^introduction"),
    dict(id="darkness", repo=SE + "joseph-conrad_short-fiction", title="Heart of Darkness", author="Joseph Conrad", files=["heart-of-darkness"]),
    dict(id="timemachine", repo=SE + "h-g-wells_the-time-machine", title="The Time Machine", author="H. G. Wells"),
    dict(id="bushido", repo=GT + "Bushido-the-Soul-of-Japan_12096", txt="12096-0.txt", enc="utf-8", title="Bushido: The Soul of Japan", author="Inazo Nitobe",
         start=r"^BUSHIDO AS AN ETHICAL SYSTEM", caps_join=True, chapter=r"^[A-Z][A-Z ,.'’;:?-]{5,}$", title_case=True, run_in=True, pg=12096),
    dict(id="gatsby", repo=SE + "f-scott-fitzgerald_the-great-gatsby", title="The Great Gatsby", author="F. Scott Fitzgerald"),
    dict(id="wallpaper", repo=GT + "The-Yellow-Wallpaper_1952", txt="1952-0.txt", enc="utf-8", title="The Yellow Wallpaper", author="Charlotte Perkins Gilman",
         chapter=r"^THE YELLOW WALLPAPER$", title_case=True, skip_lines=r"^By Charlotte Perkins Gilman$", pg=1952),
    dict(id="consolation", repo=SE + "boethius_the-consolation-of-philosophy_h-r-james", title="The Consolation of Philosophy", author="Boethius", by="H. R. James",
         flat_all=True),
    dict(id="poe", repo=SE + "edgar-allan-poe_short-fiction", title="The Telltale Heart and Other Stories", author="Edgar Allan Poe",
         files=["the-telltale-heart", "the-cask-of-amontillado", "the-masque-of-the-red-death", "the-black-cat", "the-fall-of-the-house-of-usher", "the-pit-and-the-pendulum"], order=True),
    dict(id="ethanfrome", repo=SE + "edith-wharton_ethan-frome", title="Ethan Frome", author="Edith Wharton", skip_files=r"^introduction", file_titles=True),
    # Dec 31 (Edward: "I also want to add for the books the Quran and the Bible").
    dict(id="bible", repo="TehShrike/world-english-bible", make="bible", title="The Bible", author="The holy book of Christianity", by="World English Bible"),
    dict(id="quran", repo=GT + "Three-Translations-of-The-Koran--Al-Qur-an--side-by-side_16955", txt="16955.txt", make="quran", title="The Quran", author="The holy book of Islam",
         by="Marmaduke Pickthall", pg=16955),
]

# ---------- small helpers ----------

def local(tag):
    return tag.split("}")[-1] if isinstance(tag, str) else ""


def etypes(el):
    return (el.get(EPUB_TYPE) or "").split()


def classes(el):
    return (el.get("class") or "").split()


def words(text):
    return len(re.findall(r"[\w’'-]+", re.sub(r"<[^>]+>", " ", re.sub(r"<v>.*?</v>", "", text))))


def block_words(b):
    if isinstance(b, str):
        return words(b)
    if "v" in b:
        return sum(words(x) for x in b["v"])
    if "a" in b:
        return words(b["a"])  # b["n"] is the verse's number here
    return words(b.get("h") or b.get("q") or b.get("m") or b.get("n") or "")


def tidy(s):
    """Whitespace from the pretty-printed source collapses to one space; <br/> (\x03) becomes a line break."""
    s = s.replace("\u2060", "").replace("<", "‹").replace(">", "›")
    s = re.sub(r"[ \t\r\n\u00a0]+", lambda m: "\u00a0" if m.group(0) == "\u00a0" else " ", s)
    s = re.sub(r" ?\x03 ?", "\n", s)
    s = s.replace("\x01", "<i>").replace("\x02", "</i>")
    s = re.sub(r"<i>(\s*)</i>", r"\1", s)
    s = s.replace("</i><i>", "")
    s = re.sub(r"<i>(\s+)", r"\1<i>", s)
    s = re.sub(r"(\s+)</i>", r"</i>\1", s)
    return s.strip()


def inline(el):
    parts = []

    def walk(node):
        name = local(node.tag)
        skip = (name == "a" and "noteref" in etypes(node)) or name in ("img", "figure")
        if not skip:
            if name == "br":
                parts.append("\x03")
            else:
                it = name in ITALIC
                if it:
                    parts.append("\x01")
                if node.text:
                    parts.append(node.text)
                for c in node:
                    walk(c)
                if it:
                    parts.append("\x02")
        if node.tail:
            parts.append(node.tail)

    if el.text:
        parts.append(el.text)
    for c in el:
        walk(c)
    return tidy("".join(parts))


def heading_text(el):
    t = re.sub(r"</?i>", "", inline(el))
    return re.sub(r"\s+", " ", t).strip()


def verse_lines(p):
    lines = []
    for c in p:
        name = local(c.tag)
        if name == "br":
            continue
        if name == "span":
            ind = next((int(x[1:]) for x in classes(c) if re.fullmatch(r"i\d", x)), 0)
            t = inline(c)
            if t:
                lines.append("\u2002\u2002" * ind + t)
    if not lines:
        t = inline(p)
        lines = [x for x in t.split("\n") if x.strip()]
    return lines


def title_of(sec):
    """(title, subtitle) from a section's own heading, hgroup or header."""
    for c in sec:
        name = local(c.tag)
        if name in H:
            return heading_text(c), None
        if name == "hgroup":
            hs = [x for x in c if local(x.tag) in H or local(x.tag) == "p"]
            if not hs:
                return None, None
            t = heading_text(hs[0])
            s = heading_text(hs[1]) if len(hs) > 1 else None
            return t, s
        if name == "header":
            inner = [x for x in c if local(x.tag) in H or local(x.tag) == "hgroup"]
            if inner:
                sub = ET.Element("section")
                sub.extend(inner)
                return title_of(sub)
        if name in ("p", "blockquote", "section", "div"):
            break
    return None, None


def is_title(el):
    name = local(el.tag)
    if name in H or name == "hgroup":
        return True
    return name == "header" and any(local(x.tag) in H or local(x.tag) == "hgroup" for x in el)


def blocks_of(el, out, poem=False):
    """The content blocks inside el (not its title), in order."""
    for c in el:
        one(c, out, poem)


def one(c, out, poem=False):
    """One element as content blocks."""
    if True:
        name = local(c.tag)
        types = set(etypes(c))
        if name == "section":
            return  # the section walker handles these
        if name == "p":
            if poem or types & POEM or "verse" in classes(c):
                ls = verse_lines(c)
                if ls:
                    out.append({"v": ls})
            else:
                t = inline(c)
                if t:
                    out.append(t)
        elif name in H:
            t = heading_text(c)
            if t:
                out.append({"h": t})
        elif name == "hgroup":
            t, s = title_of(wrap(c))
            if t:
                out.append({"h": f"{t}. {s}" if s else t})
        elif name == "blockquote":
            sub = []
            blocks_of(c, sub, poem or bool(types & POEM))
            for b in sub:
                if isinstance(b, str):
                    out.append({"q": b})
                else:
                    out.append(dict(b, q=b.get("q", 1)) if "v" in b else b)
        elif name == "hr":
            out.append({"br": 1})
        elif name in ("div", "header", "footer", "article", "aside", "figure", "figcaption"):
            if name in ("figure", "figcaption"):
                return
            blocks_of(c, out, poem or bool(types & POEM))
        elif name in ("ol", "ul"):
            n = 0
            for li in c:
                if local(li.tag) != "li":
                    continue
                n += 1
                inner = []
                blocks_of(li, inner, poem)
                t = " ".join(x for x in inner if isinstance(x, str)) or inline(li)
                if t:
                    out.append(f"{n}. {t}" if name == "ol" else f"• {t}")
        elif name == "table":
            for tr in c.iter():
                if local(tr.tag) != "tr":
                    continue
                tds = [td for td in tr if local(td.tag) in ("td", "th")]
                cells = [inline(td) for td in tds]
                if tds and "z3998:persona" in etypes(tds[0]) and len(cells) > 1:
                    out.append(f"<b>{cells[0]}.</b> " + " ".join(x for x in cells[1:] if x))  # a dialogue: who speaks
                elif any(cells):
                    out.append("  ".join(x for x in cells if x))
        elif name == "cite":
            t = inline(c)
            if t:
                out.append({"q": f"— {t}"})
        elif name in ("img",):
            return
        else:
            t = inline(c)
            if t:
                out.append(t)


def wrap(el):
    s = ET.Element("section")
    s.append(el)
    return s

# ---------- Standard Ebooks ----------

def spine(repo_dir):
    opf = open(os.path.join(repo_dir, "src/epub/content.opf"), encoding="utf-8").read()
    items = dict(re.findall(r'<item[^>]*?href="text/([^"]+)"[^>]*?id="([^"]+)"', opf))
    ids = re.findall(r'<itemref idref="([^"]+)"', opf)
    # items maps href → id in some files and id → href in others; normalise to the file names in spine order.
    by_id = {}
    for m in re.finditer(r"<item\b[^>]*>", opf):
        tag = m.group(0)
        href = re.search(r'href="([^"]+)"', tag)
        iid = re.search(r'\bid="([^"]+)"', tag)
        if href and iid and href.group(1).startswith("text/"):
            by_id[iid.group(1)] = href.group(1)[5:]
    return [by_id[i] for i in ids if i in by_id]


def se_book(b):
    d = os.path.join(CACHE, b["repo"].split("/")[1])
    files = spine(d)
    want = b.get("files")
    chapters, labels = [], {}

    def chain_of(pid):
        out = []
        while pid and pid in labels:
            lab, parent = labels[pid]
            if lab:
                out.insert(0, lab)
            pid = parent
        return out

    def walk(sec, chain, top, parent_id=None):
        sid = sec.get("id") or ""
        if b.get("skip_sections") and re.search(b["skip_sections"], sid):
            return
        parent = sec.get("data-parent") if top else parent_id
        if top and parent:
            chain = chain_of(parent)
        t, s = title_of(sec)
        label = f"{t}. {s}" if t and s else t or s
        labels[sid] = (label, parent)
        content = []
        subs = [c for c in sec if local(c.tag) == "section"]
        # A titled piece whose parts are only numbered (Zarathustra's discourses, the 81 short chapters of the Tao Te
        # Ching inside a part, Seneca's sections) stays one chapter, the numbers as headings inside it.
        flat = b.get("flat_all") and bool(subs) or (bool(subs) and all(re.fullmatch(r"[0-9IVXLCDM]+\.?", (title_of(x)[0] or "").strip()) and not title_of(x)[1] for x in subs)
                and sum(words(" ".join(x.itertext())) for x in subs) / len(subs) < 1200)
        for c in sec:
            if is_title(c):
                continue
            if local(c.tag) == "section" and flat:
                ct, cs = title_of(c)
                ht = (ct or "").strip().rstrip(".")
                if ht and cs and b.get("flat_all"):
                    ht = f"{ht}. {cs}"
                if ht:
                    content.append({"h": ht})
                for x in c:
                    if not is_title(x):
                        one(x, content)
                continue
            if local(c.tag) == "section":
                if content:
                    chapters.append({"t": t, "s": s, "c": chain, "b": content, "id": sid})
                    content = []
                walk(c, chain + ([label] if label else []), False, sid)
            else:
                one(c, content)
        if content:
            chapters.append({"t": t, "s": s, "c": chain, "b": content, "id": sid})

    if want and b.get("order"):
        # A selection in our own order (the best-known story first), not the collection's.
        files = sorted([f for f in files if f[:-6] in want], key=lambda f: want.index(f[:-6]))
    for f in files:
        stem = f[:-6]
        if stem in SKIP_FILES:
            continue
        if want and stem not in want:
            continue
        if b.get("skip_files") and re.search(b["skip_files"], stem):
            continue
        root = ET.parse(os.path.join(d, "src/epub/text", f)).getroot()
        body = next(x for x in root if local(x.tag) == "body")
        head = next((x for x in root if local(x.tag) == "head"), None)
        ftitle = next(("".join(x.itertext()).strip() for x in (head if head is not None else []) if local(x.tag) == "title"), None)
        for sec in body:
            if local(sec.tag) in ("section", "article"):
                n0 = len(chapters)
                walk(sec, [], True)
                # A piece with no heading of its own (The Prophet's "On Love", Ethan Frome's prologue): the file's title.
                if b.get("file_titles") and ftitle:
                    for c in chapters[n0:]:
                        if not c.get("t") and not c.get("s") and not c.get("c"):
                            c["t"] = ftitle
    url = "https://standardebooks.org/ebooks/" + b["repo"].split("/")[1].replace("_", "/")
    col = open(os.path.join(d, "src/epub/text/colophon.xhtml"), encoding="utf-8").read()
    col = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", col))
    m = re.search(r"The cover page is adapted from (.*?)\. The cover", col)
    cover = f"Cover: {m.group(1)}." if m else None
    img = os.path.join(d, "images/cover.jpg")
    return chapters, {"src": "Standard Ebooks", "url": url, "cover": cover}, img if os.path.exists(img) else None

# ---------- Project Gutenberg plain text ----------

def smart_quotes(s):
    s = re.sub(r'(^|[\s(\[{—–-])"', r"\1“", s)
    s = s.replace('"', "”")
    s = re.sub(r"(\w)'(\w)", r"\1’\2", s)
    s = re.sub(r"(^|[\s(\[{—–-])'", r"\1‘", s)
    return s.replace("'", "’")


TITLE_SMALL = {"a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into", "nor", "of", "on", "or", "the", "to", "with"}


def nice_title(t):
    """FIRST NIGHT → First Night; RECTITUDE OR JUSTICE, → Rectitude or Justice."""
    t = t.strip().rstrip(".,;:")
    if t != t.upper():
        return t
    ws = t.lower().split()
    return " ".join(w if (i and w in TITLE_SMALL) else w[:1].upper() + w[1:] for i, w in enumerate(ws))


def pg_book(b):
    """A Project Gutenberg text. Options: start/stop (regexes on the raw line: one story out of a collection),
    chapter (a heading line), title_case (FIRST NIGHT → First Night), skip_lines, caps_join (a heading over two lines
    in capitals), run_in (Bushido's headings are part of a sentence: "…a correct sense of / COURAGE, … / to the
    consideration of which…": the sentence moves whole into the new chapter, the heading in it in bold)."""
    d = os.path.join(CACHE, b["repo"].split("/")[1])
    raw = open(os.path.join(d, b["txt"]), encoding=b["enc"], errors="replace").read().replace("\r\n", "\n").lstrip("\ufeff")
    body = raw.split("*** START OF", 1)[1].split("\n", 1)[1].split("*** END OF", 1)[0]
    body = re.split(r"\nEnd of (the )?Project Gutenberg", body)[0]
    lines = body.split("\n")
    if b.get("start"):
        k = next(i for i, ln in enumerate(lines) if re.match(b["start"], ln))
        lines = lines[k:]
    if b.get("stop"):
        k = next((i for i, ln in enumerate(lines) if i > 0 and re.match(b["stop"], ln)), len(lines))
        lines = lines[:k]
    if b.get("caps_join"):
        caps = lambda x: bool(x.strip()) and bool(re.fullmatch(r"[A-Z][A-Z ,.'’;:-]*", x.strip())) and len(x.strip()) > 3
        joined = []
        for ln in lines:
            if joined and caps(ln) and caps(joined[-1]) and not re.search(r"[.]$", joined[-1].strip()):
                joined[-1] = joined[-1].rstrip() + " " + ln.strip()
            else:
                joined.append(ln)
        lines = joined
    skip = re.compile(b["skip_lines"]) if b.get("skip_lines") else None
    rx = re.compile(b["chapter"])
    chapters, cur, para = [], None, []

    def flush():
        if cur is not None and para:
            t = " ".join(x.strip() for x in para)
            t = re.sub(r"\s{2,}", " ", t).strip()
            if b.get("lang") == "de":
                t = t.replace(" -- ", " – ").replace("--", "–")
            else:
                # "--" is the typewriter's dash: an em dash, like the printed book.
                t = smart_quotes(re.sub(r"\s*--\s*", "—", t).replace(" - ", " – "))
            t = re.sub(r"_([^_]+)_", r"<i>\1</i>", t)
            cur["b"].append(t)
        para.clear()

    i = 0
    carry = None  # run_in: the start of a sentence that ends in the next chapter's heading
    while i < len(lines):
        ln = lines[i]
        if skip and skip.match(ln.strip()):
            i += 1
            continue
        if rx.match(ln.strip()):
            flush()
            head = ln.strip()
            if b.get("run_in") and chapters and chapters[-1]["b"]:
                last = chapters[-1]["b"][-1]
                if isinstance(last, str) and not re.search(r"[.!?”\"’)]$", last.strip()):
                    # The last sentence start: after . ! ? (and a closing quote), before a capital or an opening quote.
                    ends = [m.end() for m in re.finditer(r"[.!?][”\"’]?\s+(?=[A-Z“\"‘])", last)]
                    cut = ends[-1] if ends else 0
                    frag = last[cut:]
                    rest = last[:cut]
                    if rest.strip():
                        chapters[-1]["b"][-1] = rest.strip()
                    else:
                        chapters[-1]["b"].pop()
                    words_in = re.sub(r"\s+", " ", head.lower()).rstrip()
                    words_in = re.sub(r"\bbushido\b", "Bushido", words_in)
                    words_in = re.sub(r"\bjapan\b", "Japan", words_in)
                    carry = f"{frag.strip()} <b>{words_in.rstrip(',.')}</b>{',' if head.endswith(',') else ''}"
            cur = {"t": nice_title(head) if b.get("title_case") else head.rstrip("."), "s": None, "c": [], "b": []}
            if b.get("subtitle_line") and i + 1 < len(lines) and lines[i + 1].strip():
                cur["s"] = lines[i + 1].strip().replace(" - ", " · ")
                i += 1
            chapters.append(cur)
        elif not ln.strip():
            flush()
        elif cur is not None:
            if carry is not None and not para:
                ln = carry + " " + ln.strip()
                carry = None
            para.append(ln)
        i += 1
    flush()
    meta = {"src": "Project Gutenberg", "url": f"https://www.gutenberg.org/ebooks/{b['pg']}", "cover": None}
    return chapters, meta, None

# ---------- our own text (plain/<name>.txt) ----------

def own_book(b):
    """Chapters "=== n" of verse (a blank line = a new stanza) with "* " notes, gathered in the book's parts: the same
    headings as the other version, so the reader can switch between them at the same chapter."""
    text = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), b["own"]), encoding="utf-8").read()
    pieces = re.split(r"^=== (\w+)\n", text, flags=re.M)[1:]
    got = {}
    for key, body in zip(pieces[::2], pieces[1::2]):
        blocks, stanza = [], []
        for ln in body.split("\n") + [""]:
            ln = ln.strip()
            if ln and not ln.startswith("* "):
                stanza.append(ln)
                continue
            if stanza:
                blocks.append({"v": stanza, "f": 1})
                stanza = []
            if ln:
                blocks.append({"n": ln[2:]})
        got[key] = blocks
    chapters = []
    for t, a, z in b["parts"]:
        blocks = list(got.get("intro", [])) if not chapters else []
        for n in range(a, z + 1):
            blocks += [{"h": str(n)}] + got[str(n)]
        chapters.append({"t": t, "s": None, "c": [], "b": blocks})
    return chapters, {"src": "The System", "url": None, "cover": None}, None

# ---------- the Bible (World English Bible) ----------

OLD = """Genesis Exodus Leviticus Numbers Deuteronomy Joshua Judges Ruth 1_Samuel 2_Samuel 1_Kings 2_Kings 1_Chronicles 2_Chronicles
Ezra Nehemiah Esther Job Psalms Proverbs Ecclesiastes Song_of_Solomon Isaiah Jeremiah Lamentations Ezekiel Daniel Hosea Joel Amos
Obadiah Jonah Micah Nahum Habakkuk Zephaniah Haggai Zechariah Malachi""".split()
NEW = """Matthew Mark Luke John Acts Romans 1_Corinthians 2_Corinthians Galatians Ephesians Philippians Colossians 1_Thessalonians
2_Thessalonians 1_Timothy 2_Timothy Titus Philemon Hebrews James 1_Peter 2_Peter 1_John 2_John 3_John Jude Revelation""".split()


def bible_chapters(items):
    """One book's flat list (paragraphs, lines of verse, headings) → { chapter: blocks } with the verse numbers in the text."""
    out, order = {}, []
    ch = None
    buf, kind = [], None  # the paragraph ("p", one string) or the stanza ("v", its lines) being filled
    seen, heads = set(), []

    def put(b):
        out[ch].append(b)

    def flush():
        nonlocal buf
        if kind == "p":
            t = re.sub(r"\s+", " ", "".join(buf)).strip()
            if t:
                put(t)
        elif kind == "v":
            ls = [re.sub(r"\s+", " ", x).strip() for x in buf]
            ls = [x for x in ls if x]
            if ls:
                put({"v": ls})
        buf = []

    for x in items:
        ty = x["type"]
        if ty in ("paragraph start", "stanza start"):
            flush()
            kind = "p" if ty == "paragraph start" else "v"
            buf = [] if kind == "p" else [""]
        elif ty in ("paragraph end", "stanza end"):
            flush()
            kind = None
        elif ty == "line break":
            if kind == "v":
                buf.append("")
        elif ty == "header":
            flush()
            heads.append(x["value"].strip())
        elif ty == "break":
            flush()
            put({"br": 1})
        elif ty in ("paragraph text", "line text"):
            c, v, t = x["chapterNumber"], x["verseNumber"], x["value"]
            if not t.strip():
                continue  # five verses this translation leaves out of the text (Acts 8:37…): their number goes too
            if c != ch:
                if ch is not None:
                    flush()  # a paragraph that runs into the next chapter is cut at the number, like in print
                ch = c
                if c not in out:
                    out[c] = []
                    order.append(c)
                if kind == "v" and not buf:
                    buf = [""]
            for h in heads:
                put({"m": h, "s": 1})
            heads = []
            if (c, v) not in seen:
                seen.add((c, v))
                t = f"<v>{v}</v>{t}"
            if kind == "v":
                buf[-1] += t
            else:
                buf.append(t)
    flush()
    assert not heads
    return [(c, out[c]) for c in order], seen


def bible_book(b):
    d = os.path.join(CACHE, b["repo"].split("/")[1], "json")
    chapters, books = [], []
    for o, names in ((1, OLD), (2, NEW)):
        for name in names:
            title = name.replace("_", " ")
            chs, _ = bible_chapters(json.load(open(os.path.join(d, title.lower().replace(" ", "") + ".json"), encoding="utf-8")))
            books.append({"t": title, "at": len(chapters), "n": len(chs), "o": o})
            for c, blocks in chs:
                chapters.append({"t": title if len(chs) == 1 else f"{'Psalm' if title == 'Psalms' else title} {c}", "s": None, "c": [title], "b": blocks})
    return chapters, {"src": "worldenglish.bible", "url": "https://worldenglish.bible", "cover": None, "books": books}, None

# ---------- the Quran (Pickthall) ----------

# The surahs' usual names in English letters, and what they mean.
SURAHS = """Al-Fatihah|The Opening;Al-Baqarah|The Cow;Al Imran|The Family of Imran;An-Nisa|Women;Al-Maidah|The Table Spread;Al-Anam|Cattle;Al-Araf|The Heights;Al-Anfal|The Spoils of War;
At-Tawbah|Repentance;Yunus|Jonah;Hud|Hud;Yusuf|Joseph;Ar-Rad|The Thunder;Ibrahim|Abraham;Al-Hijr|The Rocky Tract;An-Nahl|The Bee;Al-Isra|The Night Journey;Al-Kahf|The Cave;Maryam|Mary;Ta-Ha|Ta-Ha;
Al-Anbiya|The Prophets;Al-Hajj|The Pilgrimage;Al-Muminun|The Believers;An-Nur|The Light;Al-Furqan|The Criterion;Ash-Shuara|The Poets;An-Naml|The Ant;Al-Qasas|The Story;Al-Ankabut|The Spider;Ar-Rum|The Romans;
Luqman|Luqman;As-Sajdah|The Prostration;Al-Ahzab|The Clans;Saba|Sheba;Fatir|The Originator;Ya-Sin|Ya-Sin;As-Saffat|Those Who Set the Ranks;Sad|Sad;Az-Zumar|The Throngs;Ghafir|The Forgiver;
Fussilat|Explained in Detail;Ash-Shura|Consultation;Az-Zukhruf|Ornaments of Gold;Ad-Dukhan|Smoke;Al-Jathiyah|Crouching;Al-Ahqaf|The Sandhills;Muhammad|Muhammad;Al-Fath|Victory;Al-Hujurat|The Private Apartments;Qaf|Qaf;
Adh-Dhariyat|The Winnowing Winds;At-Tur|The Mount;An-Najm|The Star;Al-Qamar|The Moon;Ar-Rahman|The Beneficent;Al-Waqiah|The Event;Al-Hadid|Iron;Al-Mujadilah|She Who Disputes;Al-Hashr|The Exile;Al-Mumtahanah|She Who Is Examined;
As-Saff|The Ranks;Al-Jumuah|Friday;Al-Munafiqun|The Hypocrites;At-Taghabun|Mutual Disillusion;At-Talaq|Divorce;At-Tahrim|Banning;Al-Mulk|The Sovereignty;Al-Qalam|The Pen;Al-Haqqah|The Reality;Al-Maarij|The Ascending Stairways;
Nuh|Noah;Al-Jinn|The Jinn;Al-Muzzammil|The Enshrouded One;Al-Muddaththir|The Cloaked One;Al-Qiyamah|The Rising of the Dead;Al-Insan|Man;Al-Mursalat|The Emissaries;An-Naba|The Tidings;An-Naziat|Those Who Drag Forth;Abasa|He Frowned;
At-Takwir|The Overthrowing;Al-Infitar|The Cleaving;Al-Mutaffifin|Defrauding;Al-Inshiqaq|The Sundering;Al-Buruj|The Constellations;At-Tariq|The Morning Star;Al-Ala|The Most High;Al-Ghashiyah|The Overwhelming;Al-Fajr|The Dawn;Al-Balad|The City;
Ash-Shams|The Sun;Al-Layl|The Night;Ad-Duha|The Morning Hours;Ash-Sharh|Relief;At-Tin|The Fig;Al-Alaq|The Clot;Al-Qadr|Power;Al-Bayyinah|The Clear Proof;Az-Zalzalah|The Earthquake;Al-Adiyat|The Coursers;
Al-Qariah|The Calamity;At-Takathur|Rivalry in Worldly Increase;Al-Asr|The Declining Day;Al-Humazah|The Traducer;Al-Fil|The Elephant;Quraysh|Quraysh;Al-Maun|Small Kindnesses;Al-Kawthar|Abundance;Al-Kafirun|The Disbelievers;An-Nasr|Divine Support;
Al-Masad|Palm Fibre;Al-Ikhlas|Sincerity;Al-Falaq|The Daybreak;An-Nas|Mankind"""
BASMALA = "In the name of Allah, the Beneficent, the Merciful."
# One slip in the file, checked against a second copy of the same translation.
SLIPS = {(6, 32): ("a pastime and a spot", "a pastime and a sport")}


def quran_verses(raw, who="P"):
    """{ (surah, verse): text } of one translator (Y, P or S) from Project Gutenberg's three side by side."""
    body = raw.split("*** START OF", 1)[1].split("*** END OF", 1)[0].replace("\r\n", "\n")
    out, at, take = {}, None, None
    for ln in body.split("\n"):
        m = re.match(r"^(\d+)\.(\d+)\s*$", ln)
        if m:
            # Four numbers are damaged in the file ("0.033" between 17:32 and 17:34): the verse after the one before.
            whole = len(m.group(1)) == len(m.group(2)) == 3
            at, take = (int(m.group(1)), int(m.group(2))) if whole else (at[0], at[1] + 1), None
            continue
        m = re.match(r"^([YPS]):\s?(.*)$", ln)
        if m and at:
            take = m.group(1) == who
            if take:
                out[at] = m.group(2).strip()
            continue
        if not ln.strip():
            take = None if take and out.get(at) else take
            continue
        if take:
            out[at] += " " + ln.strip()
    return {k: re.sub(r"\s+", " ", v).strip() for k, v in out.items()}


def quran_book(b):
    raw = open(os.path.join(CACHE, b["repo"].split("/")[1], b["txt"]), encoding="utf-8").read()
    verses = quran_verses(raw)
    names = [x.strip().split("|") for x in SURAHS.replace("\n", "").split(";")]
    where = {int(m.group(1)): (int(m.group(2)), m.group(3).strip()) for m in re.finditer(r"Chapter (\d+):\s*\n\s*\n.+?\n\s*Total Verses: (\d+)\s+Revealed At: (\w+)", raw)}
    assert len(names) == len(where) == 114 and len(verses) == 6236, (len(names), len(where), len(verses))
    chapters = []
    for n in range(1, 115):
        count, place = where[n]
        blocks = [{"m": f"{'Makkah' if place == 'MAKKA' else 'Madinah'}, {count} verses", "s": 1}]
        if n not in (1, 9):  # in surah 1 it's the first verse; surah 9 has none
            blocks.append({"m": BASMALA})
        for v in range(1, count + 1):
            t = verses[(n, v)]
            if (n, v) in SLIPS:
                assert SLIPS[(n, v)][0] in t
                t = t.replace(*SLIPS[(n, v)])
            t = re.sub(r"\s*-$", "—", re.sub(r"\s*--\s*", "—", t))  # a verse that runs on into the next one
            t = smart_quotes(t.replace(" - ", " – "))
            blocks.append({"a": t, "n": v})
        name, meaning = names[n - 1]
        chapters.append({"t": f"Surah {n}", "s": name if name == meaning else f"{name}, {meaning}", "c": [], "b": blocks})
    return chapters, {"src": "Project Gutenberg", "url": f"https://www.gutenberg.org/ebooks/{b['pg']}", "cover": None}, None

# ---------- shaping ----------

def shape(chs):
    # A short untitled page (an epigraph, a dedication) goes at the start of the next chapter, as a quote.
    out, carry = [], []
    for c in chs:
        w = sum(block_words(x) for x in c["b"])
        if not c.get("t") and not c.get("s") and w < 160:
            carry += [{"q": x} if isinstance(x, str) else x for x in c["b"]]
            continue
        if carry:
            c["b"] = carry + c["b"]
            carry = []
        out.append(c)
    if carry and out:
        out[-1]["b"] += carry
    # Many tiny chapters (the Tao Te Ching's 81, the Enchiridion's 53) become pages of ~2,500 words, each piece
    # keeping its number as a heading.
    if len(out) > 12 and sum(sum(block_words(x) for x in c["b"]) for c in out) / len(out) < 600:
        grouped, cur, cw = [], None, 0
        for c in out:
            w = sum(block_words(x) for x in c["b"])
            if cur is None or cw + w > 2600 or cur["c"] != c["c"]:
                cur = {"t": c["t"], "last": c["t"], "s": None, "c": c["c"], "b": []}
                grouped.append(cur)
                cw = 0
            cur["b"].append({"h": f"{c['t'] or ''}. {c['s']}".lstrip(". ") if c.get("s") else c["t"] or ""})
            cur["b"] += c["b"]
            cur["last"] = c["t"]
            cw += w
        for g in grouped:
            if g["last"] != g["t"] and g["t"] and g["last"]:
                g["t"] = f"{g['t']}–{g['last']}"
            g.pop("last")
        out = grouped
    res = split_long(out)
    for c in res:
        c["w"] = sum(block_words(x) for x in c["b"])
    return res


def split_long(out):
    """Very long chapters are split at paragraphs into parts of ~5,000 words (one chapter is rendered at a time)."""
    res = []
    for c in out:
        ws = [block_words(x) for x in c["b"]]
        total = sum(ws)
        if total <= 8000:
            res.append(c)
            continue
        n = -(-total // 5000)
        size = total / n
        part, pw, k = [], 0, 1
        pieces = []
        for x, w in zip(c["b"], ws):
            part.append(x)
            pw += w
            if pw >= size * k and len(pieces) < n - 1 and (isinstance(x, str) or "a" in x):
                pieces.append(part)
                part, k = [], k + 1
        pieces.append(part)
        for j, p in enumerate(pieces):
            res.append({**c, "b": p, "n": f"{j + 1}/{len(pieces)}"})
    return res


def build(b):
    holy = {"bible": bible_book, "quran": quran_book}.get(b.get("make"))
    chs, meta, img = (holy or (own_book if b.get("own") else pg_book if b["repo"].startswith(GT) else se_book))(b)
    if holy:  # its own chapters, exactly as they are (only the longest surah comes in parts)
        chs = split_long(chs)
        for c in chs:
            c["w"] = sum(block_words(x) for x in c["b"])
    else:
        chs = shape(chs)
    if b.get("notice") and chs:
        # The licence goes with the text, where you start reading (the Project Gutenberg License asks for that).
        chs[0]["b"].insert(0, {"q": b["notice"]})
        chs[0]["b"].insert(1, {"br": 1})
        chs[0]["w"] = sum(block_words(x) for x in chs[0]["b"])
    data = {"v": 1, "id": b["id"], "title": b["title"], "author": b["author"], "by": b.get("by"), "lang": b.get("lang", "en"), **meta}
    if b.get("notice"):
        data["notice"] = b["notice"]
    if b.get("own"):
        # Our own text gets corrections that can leave the word count as it was: this changes rev with every edit.
        data["x"] = hashlib.sha1(json.dumps([c["b"] for c in chs], ensure_ascii=False).encode("utf-8")).hexdigest()[:8]
    data["words"] = sum(c["w"] for c in chs)
    data["ch"] = []
    for c in chs:
        e = {"t": c.get("t") or "", "w": c["w"], "b": c["b"]}
        if c.get("s"):
            e["s"] = c["s"]
        if c.get("c"):
            e["c"] = c["c"]
        if c.get("n"):
            e["n"] = c["n"]
        data["ch"].append(e)
    # The book in parts of ~60,000 words (<id>-<k>.json, the chapters' blocks); <id>.json is the index (titles,
    # words, which part). Opening a big book loads only the part you're in.
    os.makedirs(OUT, exist_ok=True)
    for old in os.listdir(OUT):
        if re.fullmatch(re.escape(b["id"]) + r"-\d+\.json", old):
            os.remove(os.path.join(OUT, old))
    parts, cur, cw = [], [], 0
    for e in data["ch"]:
        if cur and cw + e["w"] > CHUNK_WORDS:
            parts.append(cur)
            cur, cw = [], 0
        e["k"] = len(parts)
        cur.append(e.pop("b"))
        cw += e["w"]
    parts.append(cur)
    data["parts"] = len(parts)
    for k, blocks in enumerate(parts):
        with open(os.path.join(OUT, f"{b['id']}-{k}.json"), "w", encoding="utf-8") as f:
            json.dump(blocks, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, f"{b['id']}.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    if img:
        im = Image.open(img).convert("RGB")
        im.thumbnail((360, 540), Image.LANCZOS)
        im.save(os.path.join(OUT, f"{b['id']}.jpg"), quality=80, optimize=True, progressive=True)
    return data


def fetch(b):
    if b.get("own"):
        return
    d = os.path.join(CACHE, b["repo"].split("/")[1])
    if not os.path.isdir(d):
        os.makedirs(CACHE, exist_ok=True)
        subprocess.run(["git", "clone", "-q", "--depth", "1", f"https://github.com/{b['repo']}", d], check=True)


def write_index():
    """src/game/bookTexts.js: what the app knows about each text without downloading it."""
    rows = []
    for b in BOOKS:
        f = os.path.join(OUT, f"{b['id']}.json")
        if not os.path.exists(f):
            continue
        d = json.load(open(f, encoding="utf-8"))
        rev = hashlib.sha1(open(f, "rb").read()).hexdigest()[:8]
        e = {"rev": rev, "words": d["words"], "ch": len(d["ch"]), "parts": d["parts"], "lang": d["lang"], "src": d["src"], "url": d["url"]}
        if d.get("by"):
            e["by"] = d["by"]
        if os.path.exists(os.path.join(OUT, f"{b['id']}.jpg")):
            e["cover"] = True
        if d.get("cover"):
            e["credit"] = d["cover"]
        if d.get("notice"):
            e["notice"] = True
        rows.append(f"  {json.dumps(b['id'])}: {json.dumps(e, ensure_ascii=False)},")
    head = ("// Generated by scripts/books/build.py: the books you can read in the app (files in public/books, served by the\n"
            "// website). rev (changes when the files change, so the phone fetches them again), words, ch (chapters), parts\n"
            "// (files of ~60,000 words), lang, by (translator), src/url (the edition),\n"
            "// cover (public/books/<id>.jpg), credit (the cover painting), notice (a licence notice is part of the text).\n")
    with open(os.path.join(ROOT, "src/game/bookTexts.js"), "w", encoding="utf-8") as f:
        f.write(head + "export const BOOK_TEXTS = {\n" + "\n".join(rows) + "\n};\n")


if __name__ == "__main__":
    only = set(sys.argv[1:])
    for b in BOOKS:
        if only and b["id"] not in only:
            continue
        fetch(b)
        d = build(b)
        size = sum(os.path.getsize(os.path.join(OUT, f"{b['id']}-{k}.json")) for k in range(d["parts"]))
        print(f"{b['id']:<17} {d['words']:>7} words  {len(d['ch']):>3} chapters  {d['parts']} parts  {size // 1024:>5} KB")
    write_index()
