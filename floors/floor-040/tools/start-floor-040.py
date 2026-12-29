"""Open the local Floor 040 demo at the same origin as the original hunting save."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

DOCS = Path(__file__).resolve().parents[3] / "docs"
URL = "http://localhost:8040/demos/floor-040/"


def main():
    handler = partial(SimpleHTTPRequestHandler, directory=str(DOCS))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8040), handler)
    except OSError as error:
        print(f"無法開啟 8040 連接埠。{error}")
        input("若已開啟試玩版，請使用原視窗。按 Enter 結束。")
        return
    with server:
        print(URL, flush=True)
        print("試玩時請保留此視窗。結束後按 Ctrl+C 或關閉視窗。", flush=True)
        webbrowser.open(URL)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
