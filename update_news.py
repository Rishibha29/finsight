import json, urllib.request, urllib.parse, xml.etree.ElementTree as ET
out = {}
for country in ["India", "USA", "UK", "Japan"]:
    q = urllib.parse.quote(f"{country} stock market when:1d")
    url = f"https://news.google.com/rss/search?q={q}&hl=en-IN&gl=IN&ceid=IN:en"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    items = ET.fromstring(urllib.request.urlopen(req, timeout=30).read()).findall(".//item")[:5]
    out[country] = [[i.findtext("title"), i.findtext("pubDate"), i.findtext("link")] for i in items]
json.dump(out, open("news.json", "w"), indent=1)
