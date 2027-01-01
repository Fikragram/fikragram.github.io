"""Writes the four video lists (everyone and kids, in English and Arabic) from the channel lists next to this file."""
import concurrent.futures, json, pathlib, re, sys, time, urllib.request
import xml.etree.ElementTree as ET

here = pathlib.Path(__file__).resolve().parent
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015", "m": "http://search.yahoo.com/mrss/"}
HELPFUL = set("""
how why learn learning tutorial explained explains explanation tips tip technique techniques guide
experiment lesson process handmade build building beginner beginners science engineering history
sketch drawing composition vocabulary grammar restoration woodworking pottery craft biology physics
design recipe cook cooking mistake mistakes meaning proof puzzle philosophy psychology code coding
difference origin fix repair chord chords writing characters budget economics exercise exercises
""".split())
JUNK = set("""
prank pranks giveaway meme memes funny reaction drama viral fyp foryou roast exposed gossip
celebrity lol trending crush tiktok
""".split())
BAIT = ["wait for it", "wait for the end", "won't believe", "won’t believe", "gone wrong", "watch till the end", "watch until the end", "get rich", "make money fast", "shocking", "only 1%", "paid content", "giveaway", "free money", "merch", "pre-order", "like and subscribe"]
# Arabic words are compared without vowel marks, without "the" and "and" in front, and with one spelling of alef.
HELPFUL |= set("""
كيف لماذا ليه ليش ازاي شرح تعلم تعليم طريقه خطوات خطوه نصائح نصيحه سر اسرار تجربه تجارب علم علوم معلومه حقيقه حقائق
فرق معني اصل تاريخ قصه حضاره فيزياء كيمياء رياضيات حل لغز برمجه تصميم رسم خط تصوير اضاءه وصفه صنع تمرين مقام عزف
قاعده كلمه كلمات خطا اخطاء سبب اسباب فكره افكار زراعه اختراع هندسه
""".split())
JUNK |= set("مقلب ترند تريند مضحك ضحك ميمز فضيحه مشاهير".split())
BAIT += ["لن تصدق", "مش هتصدق", "صادم", "قبل الحذف", "شاهد للنهاية", "اربح", "خصم", "اشترك الآن"]
TRUSTED = 12  # Hand-picked channels start a little ahead.


def words(text):
    text = re.sub("[\u064b-\u0652\u0640]", "", text.lower()).translate(str.maketrans("أإآةى", "اااهي"))
    found = set(re.findall(r"[^\W_]+", text))
    return found | {re.sub("^(وال|بال|ال|و)", "", w) for w in found if re.match("[\u0621-\u064a]{4}", w)}


def score(title, summary):
    head = words(title)
    rest = words(summary) - head
    points = 50 + min(24, len(head & HELPFUL) * 8) + min(12, len(rest & HELPFUL) * 3)
    points -= min(45, len(head & JUNK) * 15) + min(15, len(rest & JUNK) * 4)
    points -= min(40, sum(b in title.lower() for b in BAIT) * 20)
    letters = [c for c in title if c.isalpha()]
    if len(letters) > 10 and sum(c.isupper() for c in letters) / len(letters) > 0.7:
        points -= 10
    points -= 8 * (title.count("#") > 3) + 6 * (title.count("!") > 2)
    return min(100, max(0, min(100, max(0, points)) + TRUSTED))


def load(channel):
    url = f"https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH{channel['id'][2:]}"
    for attempt in range(3):
        try:
            entries = ET.fromstring(urllib.request.urlopen(url, timeout=15).read()).findall("a:entry", NS)
            break
        except Exception as error:
            if attempt == 2:
                print(f"skipped {channel['name']}: {error}", file=sys.stderr)
                return []
            time.sleep(1 + attempt)
    found = []
    for e in entries:
        video, title = e.findtext("yt:videoId", "", NS), e.findtext("a:title", "", NS).strip()
        if re.fullmatch(r"[\w-]{11}", video) and title:
            summary = e.findtext("m:group/m:description", "", NS).strip()[:500]
            found.append({"id": video, "title": title, "creator": channel["name"], "channel": channel["id"], "topic": channel["topic"],
                          "score": score(title, summary), "date": e.findtext("a:published", "", NS)[:10], "text": summary[:200]})
    return found


# Kids mode is stricter: a video with any of these in its title is left out, even from a trusted channel.
UNSAFE = re.compile(r"\b(kill\w*|dead|deadly|death|dies?|died|dying|murder\w*|blood\w*|guns?|weapons?|bombs?|nuclear|wars?|sex\w*|drugs?|"
                    r"alcohol\w*|wine|beer|smok\w+|vap\w+|outbreak|pandemic|\w*pox|virus\w*|cancer|disease|explo\w+|flames?|on fire|liquid nitrogen|"
                    r"horror|terrifying|fart\w*|stupid|damn|hell|squid game|dracula|vampires?)\b", re.I)
PROMOTION = re.compile(r"@|\b(instagram|tiktok|follow now|webinar|giveaway|sale|subscribe|subscribers?|t-?shirts?|trailer|coming to meet|"
                       r"now available|sheet music|printable|play set|calendar game|behind the scenes|parents?|patreon|free trial|download|our app|world app|ebay|check out|more info|amigurumi|crochet|youtube|japanese tv|(?:funny|our) kitty|makeup|quickbuild|kid says|arabic on|your arabic|screen time|ammiya|youth matinees)\b|💛|بالبيت|تابعوا|فعاليات", re.I)


# The same for Arabic titles. A word may have "and", "the", "with" or "for" joined to its front.
UNSAFE_AR = re.compile(r"\b(?:و|ف)?(?:ال|بال|لل|ب|ل)?(?:[يت]?قتل\w*|قاتل\w*|موت\w*|مات|ماتت|يموت|تموت|ميت\w*|وفاة|دم|دماء|سلاح|أسلحة|مسدس\w*|بندقية|قنبلة|قنابل|"
                       r"انفجار\w*|حرب|حروب|حرام[يى]|جنس\w*|مخدر\w*|خمر|تدخين|سيجار\w*|سجائر|رعب|مرعب\w*|جن|جني|شيطان|شياطين|سحر أسود|عفريت|أشباح|شبح|حسد|عذاب|جهنم|انتحار|سرطان|"
                       r"حب الأب|أغضبت|هالوين|غبي|أغبياء|كلور)\b")
PROMOTION_AR = re.compile(r"تطبيق|اشترك|تابعوا|شاهدوا حلق|حلقات|خصم|رابط|كورس|البث المباشر|فعاليات|متوفر|حمّل|كواليس|واتس|طفلك|ابنك|أطفالكم|عندكم|بالبيت|فصحى|منهج|الترم|امتحان|مراجعة|مسرح|العطلة|عطلة نهاية|عيشوا مغامرة|ابهى|ذا ريج|"
                          r"الصلاة|نبيك|النبي|سورة|دعاء|أركان الإسلام|الأنبياء|رسول الله|القرآن|رمضان|صدقة|بسم الله|دينية|"
                          r"الدورة الشهرية|المسجد|القسطنطينية|هو ربي|الأضحى|عيد الفطر|لص دخل|البراز|مجلة|شاهد الفيديو|تكملة الفيديو|ان شاهدت|التكاثر|مقلب|الحلقة كامل|الحلقه كامل|قناتي|إعلان|أم خدعة|علّمي")  # Religion is left to each family.
NOT_A_TITLE = re.compile(r"البث المباشر|كورس|خصم|واتس|اكتب \W?عود|فعاليات|اصنع في الإمارات|دبلومة|منحة|رأي الطالب|احجز|المخيم|مخيم|^\W*[\d٠-٩]+ \w+،? [\d٠-٩]{4}\W*$")


def suits_arabic(video):
    """Arabic lists only take videos with a real Arabic title. Hashtags don't count."""
    title = re.sub(r"#\w+", "", video["title"])
    return bool(re.search("[\u0621-\u064a]{2}", title)) and not NOT_A_TITLE.search(title)


def suits_arabic_kids(video):
    title = tidy(video["title"])
    return suits_kids(video) and suits_arabic({"title": title}) and not (UNSAFE_AR.search(re.sub("[\u064b-\u0652]", "", video["title"])) or PROMOTION_AR.search(title))


def suits_kids(video):
    title = video["title"]
    return not (UNSAFE.search(title) or re.search(r"#ad\b|#sponsor|^ad\b", title, re.I) or PROMOTION.search(tidy(title)))


def tidy(title):
    """Shorter titles for children: no hashtags, and nothing after the first bar."""
    return re.sub(r"\s+", " ", re.sub(r"#\w+", "", title).split(" | ")[0]).strip(" |-–") or title


def collect(channels):
    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        videos = [v for found in pool.map(load, channels) for v in found]
    reached = len({v["channel"] for v in videos})
    print(f"{len(videos)} videos from {reached} of {len(channels)} channels")
    return videos if reached >= len(channels) / 2 else None


def write(name, videos):
    (here.parent / name).write_text(json.dumps({"videos": videos}, ensure_ascii=False, separators=(",", ":")))


def grow(list_name, suits, tidied):
    """YouTube lists only each channel's 15 newest Shorts. Older ones are kept, so these collections grow."""
    channels = json.loads((here / f"channels-{list_name}.json").read_text())
    new = collect(channels)
    if not new:
        return False
    file = here.parent / f"feed-{list_name}.json"
    old = json.loads(file.read_text())["videos"] if file.exists() else []
    known = {c["id"]: c for c in channels}
    merged, count, titles = {}, {}, set()
    for v in [v for v in new if suits(v)] + old:
        if v["channel"] not in known or v["id"] in merged or not suits(v) or count.get(v["channel"], 0) >= 60:
            continue
        channel, title = known[v["channel"]], tidy(v["title"]) if tidied else v["title"]
        if list_name.startswith("ar") and (v["channel"], title) in titles:
            continue  # Some channels post the same story many times.
        titles.add((v["channel"], title))
        count[v["channel"]] = count.get(v["channel"], 0) + 1
        merged[v["id"]] = {**v, "title": title, "topic": channel["topic"], "creator": channel["name"]}
    write(file.name, list(merged.values()))
    print(f"{file.name}: {len(merged)} videos, {sum(not suits(v) for v in new)} new ones left out")
    return True


if __name__ == "__main__":
    videos = collect(json.loads((here / "channels.json").read_text()))
    if videos:
        write("feed.json", videos)
    done = [grow("kids", suits_kids, True), grow("ar", suits_arabic, False), grow("ar-kids", suits_arabic_kids, True)]
    if not videos or not all(done):
        sys.exit("Too few channels answered, so an old list stays.")
