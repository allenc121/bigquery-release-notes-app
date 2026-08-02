import time
import urllib.parse
from flask import Flask, render_template, jsonify, request
import requests
import feedparser
from bs4 import BeautifulSoup
import re

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
FEED_URL_ALT = "https://cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for fast response and fallback
cache = {
    "data": None,
    "last_fetched": 0,
    "ttl": 300  # 5 minutes cache
}

def clean_html_text(html_content):
    if not html_content:
        return ""
    soup = BeautifulSoup(html_content, "html.parser")
    # Replace links with text + url if needed, or keep clean text
    text = soup.get_text(separator=" ", strip=True)
    # Remove extra spaces
    return re.sub(r'\s+', ' ', text)

def parse_release_notes(xml_content):
    feed = feedparser.parse(xml_content)
    entries = []
    
    for idx, entry in enumerate(feed.entries):
        date_title = entry.get("title", "Release Update").strip()
        updated_raw = entry.get("updated") or entry.get("published", "")
        entry_id = entry.get("id") or entry.get("link") or f"entry-{idx}"
        link = entry.get("link", "https://cloud.google.com/bigquery/docs/release-notes")
        
        # Get raw content
        raw_html = ""
        if getattr(entry, "content", None):
            raw_html = entry.content[0].value
        else:
            raw_html = entry.get("summary", "")
            
        soup = BeautifulSoup(raw_html, "html.parser")
        
        # Breakdown into items
        items = []
        current_type = "Feature"
        current_elems = []
        
        children = list(soup.children)
        if not children:
            # Fallback if no tags
            clean_txt = clean_html_text(raw_html)
            if clean_txt:
                items.append({
                    "id": f"{entry_id}-0",
                    "type": "Feature",
                    "text": clean_txt,
                    "html": raw_html,
                    "tags": extract_tags(clean_txt)
                })
        else:
            item_count = 0
            for elem in children:
                if elem.name in ["h2", "h3", "h4"]:
                    if current_elems:
                        item_html = "".join([str(e) for e in current_elems])
                        item_text = clean_html_text(item_html)
                        if item_text:
                            item_count += 1
                            items.append({
                                "id": f"{entry_id}-{item_count}",
                                "type": current_type,
                                "text": item_text,
                                "html": item_html,
                                "tags": extract_tags(item_text, current_type)
                            })
                        current_elems = []
                    current_type = elem.get_text().strip() or "Feature"
                elif elem.name in ["p", "ul", "ol", "div", "blockquote"]:
                    current_elems.append(elem)
                    
            if current_elems:
                item_html = "".join([str(e) for e in current_elems])
                item_text = clean_html_text(item_html)
                if item_text:
                    item_count += 1
                    items.append({
                        "id": f"{entry_id}-{item_count}",
                        "type": current_type,
                        "text": item_text,
                        "html": item_html,
                        "tags": extract_tags(item_text, current_type)
                    })

        # If items still empty but raw_html exists
        if not items and raw_html:
            clean_txt = clean_html_text(raw_html)
            if clean_txt:
                items.append({
                    "id": f"{entry_id}-0",
                    "type": "Update",
                    "text": clean_txt,
                    "html": raw_html,
                    "tags": extract_tags(clean_txt)
                })

        entries.append({
            "id": entry_id,
            "date": date_title,
            "updated_iso": updated_raw,
            "link": link,
            "items": items,
            "raw_html": raw_html
        })
        
    return entries

def extract_tags(text, item_type=""):
    tags = set()
    text_lower = text.lower()
    
    # Item type tag
    if item_type:
        tags.add(item_type)
        
    # Feature stage tags
    if "generally available" in text_lower or " ga " in text_lower or "(ga)" in text_lower or "is generally available" in text_lower:
        tags.add("Generally Available (GA)")
    if "preview" in text_lower:
        tags.add("Preview")
    if "deprecated" in text_lower or "deprecation" in text_lower:
        tags.add("Deprecated")
        
    # Topic tags
    keywords = {
        "SQL": ["sql", "query", "queries", "function", "operator", "syntax"],
        "Pipelines": ["pipeline", "pipelines", "task", "workflow"],
        "Data Transfer": ["data transfer", "transfer service", "ingest", "ingestion", "dts"],
        "Storage & Partitioning": ["partition", "cluster", "table", "storage", "vector"],
        "AI & ML": ["machine learning", "gemini", "ml", "model", "ai", "llm", "embedding"],
        "Security & Audit": ["audit", "iam", "permission", "encryption", "security", "kms"],
        "Performance": ["performance", "speed", "optimization", "slot", "capacity"],
        "Marketplace & Sharing": ["marketplace", "analytics hub", "listing", "share", "sharing"]
    }
    
    for tag_name, kw_list in keywords.items():
        for kw in kw_list:
            if kw in text_lower:
                tags.add(tag_name)
                break
                
    return list(tags)

def fetch_feed(force_refresh=False):
    now = time.time()
    if not force_refresh and cache["data"] is not None and (now - cache["last_fetched"]) < cache["ttl"]:
        return cache["data"], False, cache["last_fetched"]
        
    headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/atom+xml,application/xml,text/xml;q=0.9,*/*;q=0.8"
    }
    
    content = None
    try:
        resp = requests.get(FEED_URL, headers=headers, timeout=12)
        if resp.status_code == 200:
            content = resp.content
    except Exception as e:
        print(f"Error fetching main feed URL: {e}")
        
    if not content:
        try:
            resp = requests.get(FEED_URL_ALT, headers=headers, timeout=12)
            if resp.status_code == 200:
                content = resp.content
        except Exception as e:
            print(f"Error fetching alt feed URL: {e}")
            
    if not content:
        # If fetch fails but we have cached data, return cached data
        if cache["data"] is not None:
            return cache["data"], False, cache["last_fetched"]
        raise RuntimeError("Failed to fetch BigQuery release notes XML feed from Google Cloud.")

    entries = parse_release_notes(content)
    cache["data"] = entries
    cache["last_fetched"] = now
    return entries, True, now

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/release-notes")
def get_release_notes():
    force = request.args.get("refresh", "false").lower() == "true"
    try:
        entries, is_fresh, fetched_at = fetch_feed(force_refresh=force)
        
        # Calculate statistics
        total_updates = sum(len(e["items"]) for e in entries)
        all_tags = set()
        for e in entries:
            for item in e["items"]:
                all_tags.update(item["tags"])
                
        return jsonify({
            "status": "success",
            "is_fresh": is_fresh,
            "fetched_at": fetched_at,
            "fetched_at_str": time.strftime("%b %d, %Y %H:%M:%S UTC", time.gmtime(fetched_at)),
            "stats": {
                "total_releases": len(entries),
                "total_updates": total_updates,
                "tags_count": len(all_tags),
                "latest_date": entries[0]["date"] if entries else "N/A"
            },
            "entries": entries
        })
    except Exception as err:
        return jsonify({
            "status": "error",
            "message": str(err)
        }), 500

@app.route("/api/generate-tweet", methods=["POST"])
def generate_tweet():
    data = request.json or {}
    item_type = data.get("type", "Feature")
    date_str = data.get("date", "Latest")
    text = data.get("text", "")
    link = data.get("link", "https://cloud.google.com/bigquery/docs/release-notes")
    style = data.get("style", "announcement")
    
    # Truncate text cleanly for tweet preview
    clean_text = clean_html_text(text)
    
    # Emoji based on type
    emoji_map = {
        "Feature": "🚀",
        "Fix": "🛠️",
        "Changed": "⚡",
        "Deprecated": "⚠️",
        "Announcement": "📢",
        "Preview": "🧪",
        "GA": "✨"
    }
    type_emoji = emoji_map.get(item_type, "💡")

    hashtags = "#BigQuery #GoogleCloud #DataEngineering"
    
    if style == "takeaway":
        tweet_body = f"{type_emoji} BigQuery Update ({date_str}):\n{clean_text}"
        hashtags = "#BigQuery #GCP #DataAnalytics"
    elif style == "tech":
        tweet_body = f"🛠️ New in #BigQuery ({item_type}):\n{clean_text}"
        hashtags = "#DataOps #BigQuery #CloudData"
    elif style == "short":
        tweet_body = f"⚡ BigQuery {item_type} ({date_str}): {clean_text}"
        hashtags = "#BigQuery #GCP"
    else:  # Standard announcement
        tweet_body = f"🚀 BigQuery Update ({date_str}) [{item_type}]:\n{clean_text}"

    # Build full tweet text with link and hashtags
    full_tweet = f"{tweet_body}\n\n📖 Read details: {link}\n{hashtags}"
    
    # Generate Twitter intent URL
    intent_url = f"https://twitter.com/intent/tweet?text={urllib.parse.quote(full_tweet)}"
    
    return jsonify({
        "status": "success",
        "tweet_text": full_tweet,
        "intent_url": intent_url,
        "char_count": len(full_tweet),
        "is_over_limit": len(full_tweet) > 280
    })

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5050, debug=True)
