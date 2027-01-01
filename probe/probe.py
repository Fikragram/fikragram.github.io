import concurrent.futures as cf, json, pathlib, re, sys, time, urllib.parse, urllib.request, urllib.error
import xml.etree.ElementTree as ET
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015", "m": "http://search.yahoo.com/mrss/"}
def get(url, tries=2):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"Accept-Language": "en", "Cookie": "SOCS=CAI", "User-Agent": "Mozilla/5.0"}), timeout=15).read().decode("utf8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (404, 401, 403): return ""
        except Exception: pass
        time.sleep(1)
    return ""
def playable(v): return bool(get(f"https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v={v}", 1))
def about(cid, via):
    x = get(f"https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH{cid[2:]}")
    es = ET.fromstring(x).findall("a:entry", NS) if x else []
    vs = [(e.findtext("yt:videoId", "", NS), e.findtext("a:title", "", NS), e.findtext("a:published", "", NS)[:10]) for e in es]
    views = sorted(int(e.find(".//m:statistics", NS).get("views")) for e in es if e.find(".//m:statistics", NS) is not None)
    return {"id": cid, "via": via, "name": es[0].findtext("a:author/a:name", "", NS) if es else "", "n": len(vs), "newest": max((d for *_, d in vs), default=""), "oldest": min((d for *_, d in vs), default=""),
            "views": views[len(views)//2] if views else 0, "embed": sum(playable(v) for v, *_ in vs[:4]), "titles": [t for _, t, _ in vs[:6]]}
def one(line):
    handle, name = line.split("|")
    out = []
    m = re.search(r'"(?:externalId|channelId)":"(UC[\w-]{22})"', get(f"https://www.youtube.com/@{handle}"))
    if m: out.append(about(m[1], "@" + handle))
    if not out or not out[0]["n"]:
        s = get("https://www.youtube.com/results?sp=EgIQAg%3D%3D&search_query=" + urllib.parse.quote(name))
        for cid in list(dict.fromkeys(re.findall(r'"channelRenderer":\{"channelId":"(UC[\w-]{22})"', s)))[:2]:
            if not any(o["id"] == cid for o in out): out.append(about(cid, "search"))
    return name, out
names = pathlib.Path(__file__).with_name("names.txt").read_text().split("\n")
with cf.ThreadPoolExecutor(10) as p:
    for name, out in p.map(one, [n for n in names if n]):
        print("PROBE", json.dumps([name, out], ensure_ascii=False))
