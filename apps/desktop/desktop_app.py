"""Standalone WebView2 Desktop Window host for CAMPUS CLOUD."""

from __future__ import annotations

import ctypes
import os
import sys
from pathlib import Path

import webview


def _set_app_user_model_id() -> None:
    if os.name == "nt":
        try:
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(
                "CampusCloud.Desktop.App"
            )
        except Exception:
            pass


class DesktopWindowApi:
    """JavaScript-to-native window bridge exposed as window.pywebview.api."""

    def __init__(self) -> None:
        self._window: webview.Window | None = None
        self._maximized = True

    def attach(self, window: webview.Window) -> None:
        self._window = window

    def minimize(self) -> None:
        if self._window is not None:
            self._window.minimize()

    def toggle_maximize(self) -> bool:
        if self._window is None:
            return self._maximized
        try:
            import clr  # type: ignore

            clr.AddReference("System.Windows.Forms")
            import System.Drawing as Drawing  # type: ignore
            import System.Windows.Forms as WinForms  # type: ignore

            for form in WinForms.Application.OpenForms:
                area = WinForms.Screen.FromControl(form).WorkingArea

                def _apply(f=form, a=area, want_max=not self._maximized):
                    if want_max:
                        f.Bounds = a
                    else:
                        w = min(1280, max(1024, int(a.Width * 0.8)))
                        h = min(820, max(680, int(a.Height * 0.82)))
                        f.Bounds = Drawing.Rectangle(
                            a.X + (a.Width - w) // 2,
                            a.Y + (a.Height - h) // 2,
                            w,
                            h,
                        )

                form.Invoke(WinForms.MethodInvoker(_apply))
            self._maximized = not self._maximized
            return self._maximized
        except Exception:
            if self._maximized:
                self._window.restore()
                self._maximized = False
            else:
                self._window.maximize()
                self._maximized = True
            return self._maximized

    def close(self) -> None:
        if self._window is not None:
            self._window.destroy()


def _apply_native_bounds_and_icon() -> None:
    ico_path = Path(__file__).resolve().parent / "campuscloud.ico"
    if os.name != "nt":
        return
    try:
        import clr  # type: ignore

        clr.AddReference("System.Windows.Forms")
        clr.AddReference("System.Drawing")
        import System.Drawing as Drawing  # type: ignore
        import System.Windows.Forms as WinForms  # type: ignore

        icon = Drawing.Icon(str(ico_path)) if ico_path.is_file() else None
        for form in WinForms.Application.OpenForms:
            def _configure(f=form):
                if icon is not None:
                    f.Icon = icon
                area = WinForms.Screen.FromControl(f).WorkingArea
                f.StartPosition = WinForms.FormStartPosition.Manual
                f.Bounds = area

            form.Invoke(WinForms.MethodInvoker(_configure))
    except Exception:
        pass


def main() -> int:
    _set_app_user_model_id()
    url = "http://127.0.0.1:4310/desktop/app"
    api = DesktopWindowApi()
    window = webview.create_window(
        title="CAMPUS CLOUD",
        url=url,
        js_api=api,
        frameless=True,
        easy_drag=False,
        x=0,
        y=0,
        width=1280,
        height=800,
        min_size=(1024, 680),
        background_color="#070709",
    )
    api.attach(window)
    webview.start(_apply_native_bounds_and_icon, gui="edgechromium", debug=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
