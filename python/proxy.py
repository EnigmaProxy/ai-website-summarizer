import json
from pathlib import Path
from typing import TypedDict


class ProxySettings(TypedDict):
    server: str
    username: str
    password: str


PROXY_SETTINGS_FILE = Path(__file__).resolve().parent.parent / "nodejs" / "data" / "proxy.json"


def create_proxy(
    username: str | None = None,
    password: str | None = None,
    server: str | None = None,
) -> ProxySettings | None:
    if username is None and password is None and server is None:
        if not PROXY_SETTINGS_FILE.exists():
            return None
        value = json.loads(PROXY_SETTINGS_FILE.read_text(encoding="utf-8"))
        if not isinstance(value, dict) or not isinstance(value.get("server"), str):
            raise ValueError("Invalid saved proxy settings. Re-save the connection in the dashboard.")
        if not all(isinstance(value.get(key, ""), str) for key in ("username", "password")):
            raise ValueError("Invalid saved proxy credentials.")
        if bool(value.get("username")) != bool(value.get("password")):
            raise ValueError("Saved proxy configuration is incomplete.")
        return {"server": value["server"], "username": value.get("username", ""), "password": value.get("password", "")}
    if not username and not password:
        return None
    if not username or not password:
        raise ValueError(
            "Proxy configuration is incomplete. Provide both username and "
            "password, or save a connection in the dashboard."
        )
    return {
        "server": server or "http://resi.enigmaproxy.net:12321",
        "username": username,
        "password": password,
    }
