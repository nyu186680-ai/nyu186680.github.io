"""本地静态服务器：让手机在同一 Wi-Fi 下访问刷题系统。

用法：
    python tools/serve.py            # 默认 8000 端口
    python tools/serve.py 8080       # 指定端口

启动后终端会打印手机可访问的地址，手机浏览器打开该地址即可刷题。
"""
import http.server
import os
import socket
import socketserver
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def lan_ip():
    """取本机在局域网中的 IPv4（不实际发包）。"""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    socketserver.TCPServer.allow_reuse_address = True
    try:
        with socketserver.TCPServer(("0.0.0.0", PORT), Handler) as httpd:
            ip = lan_ip()
            print("=" * 52)
            print("  智能刷题系统 · 本地服务已启动")
            print(f"  电脑访问：http://localhost:{PORT}/")
            print(f"  手机访问：http://{ip}:{PORT}/")
            print("  （手机需与本电脑连同一个 Wi-Fi）")
            print("  按 Ctrl+C 停止")
            print("=" * 52)
            httpd.serve_forever()
    except OSError as e:
        print(f"端口 {PORT} 启动失败：{e}\n可换一个端口重试：python tools/serve.py 8080")
