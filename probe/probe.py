import concurrent.futures as cf, json, pathlib, re, time, urllib.parse, urllib.request, urllib.error
import xml.etree.ElementTree as ET
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015", "m": "http://search.yahoo.com/mrss/"}
def get(url, tries=3):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"Accept-Language": "ar", "Cookie": "SOCS=CAI", "User-Agent": "Mozilla/5.0"}), timeout=15).read().decode("utf8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (404, 401, 403): return ""
        except Exception: pass
        time.sleep(1 + i)
    return ""
def about(cid):
    x = get(f"https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH{cid[2:]}")
    es = ET.fromstring(x).findall("a:entry", NS) if x else []
    if len(es) < 6: return None
    t = [e.findtext("a:title", "", NS) for e in es]
    views = sorted(int(e.find(".//m:statistics", NS).get("views")) for e in es if e.find(".//m:statistics", NS) is not None)
    ids = [e.findtext("yt:videoId", "", NS) for e in es]
    return {"id": cid, "name": es[0].findtext("a:author/a:name", "", NS), "n": len(es), "newest": max(e.findtext("a:published", "", NS)[:10] for e in es),
            "views": views[len(views)//2] if views else 0, "arabic": sum(bool(re.search("[\u0600-\u06ff]{3}", x)) for x in t) / len(t),
            "embed": sum(bool(get(f"https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v={v}", 1)) for v in ids[:2]), "titles": t}
qs = [l.split("|") for l in pathlib.Path(__file__).with_name("q.txt").read_text().split("\n") if "|" in l]
def find(q):
    s = get("https://www.youtube.com/results?sp=EgIQAg%3D%3D&search_query=" + urllib.parse.quote(q[1]))
    return [(c, q[0], q[1]) for c in list(dict.fromkeys(re.findall(r'"channelRenderer":\{"channelId":"(UC[\w-]{22})"', s)))[:14]]
with cf.ThreadPoolExecutor(12) as p:
    seen = {}
    for found in p.map(find, qs):
        for c, t, q in found: seen.setdefault(c, (t, q))
    print("found", len(seen))
    for (c, (t, q)), o in zip(seen.items(), p.map(about, seen)):
        if o: print("PROBE", json.dumps({**o, "topic": t, "q": q}, ensure_ascii=False))
