import os
from typing import TypedDict


class ProxySettings(TypedDict):
    server: str
    username: str
    password: str


def create_proxy(
    username: str | None = None,
    password: str | None = None,
    server: str | None = None,
) -> ProxySettings | None:
    username = username if username is not None else os.getenv("PROXY_USERNAME")
    password = password if password is not None else os.getenv("PROXY_PASSWORD")
    if not username and not password:
        return None
    if not username or not password:
        raise ValueError(
            "Proxy configuration is incomplete. Set both PROXY_USERNAME and "
            "PROXY_PASSWORD, or leave both unset to connect directly."
        )
    return {
        "server": server or os.getenv("PROXY_SERVER", "http://resi.enigmaproxy.net:12321"),
        "username": username,
        "password": password,
    }
