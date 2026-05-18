import os
import json
import time
import threading
from datetime import datetime
import psutil
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler

try:
    import win32gui
except ImportError:
    win32gui = None

from models import TPEvent

def classify_window(name):
    name_lower = name.lower()
    if any(ide in name_lower for ide in ["vscode", "pycharm", "sublime", "vim", "visual studio", "idea"]):
        return "ide"
    if any(browser in name_lower for browser in ["chrome", "firefox", "edge", "safari"]):
        return "browser"
    if any(term in name_lower for term in ["cmd", "terminal", "powershell", "bash", "mintty"]):
        return "terminal"
    if any(comp in name_lower for comp in ["python", "gcc", "javac", "java", "g++"]):
        return "compiler"
    return "other"

class CodeFileHandler(FileSystemEventHandler):
    def __init__(self, tracker_logger):
        self.tracker_logger = tracker_logger

    def _handle_event(self, event):
        if event.is_directory:
            return
        ext = os.path.splitext(event.src_path)[1].lower()
        if ext in ['.py', '.c', '.java', '.cpp', '.js', '.jsx', '.html', '.css']:
            self.tracker_logger("file_modified", {
                "file": os.path.basename(event.src_path),
                "full_path": event.src_path
            })

    def on_modified(self, event):
        self._handle_event(event)

    def on_created(self, event):
        self._handle_event(event)


class TPTracker:
    def __init__(self, session_id, watch_path=".", db=None):
        self.session_id = session_id
        self.running = False
        self.events = []
        self.db = db
        self.observer = None
        self.watch_path = watch_path
        self._app_context = None

    def set_app_context(self, app):
        self._app_context = app

    def start_tracking(self):
        self.running = True
        
        threading.Thread(target=self._monitor_active_window, daemon=True).start()
        
        self.observer = Observer()
        handler = CodeFileHandler(self.log_event)
        self.observer.schedule(handler, self.watch_path, recursive=True)
        self.observer.start()
        
        threading.Thread(target=self._monitor_processes, daemon=True).start()

    def _monitor_active_window(self):
        last_window = ""
        while self.running:
            if win32gui:
                try:
                    hwnd = win32gui.GetForegroundWindow()
                    window = win32gui.GetWindowText(hwnd)
                    if window != last_window and window.strip():
                        self.log_event("active_window", {
                            "window": window,
                            "category": classify_window(window)
                        })
                        last_window = window
                except Exception:
                    pass
            time.sleep(2)

    def _monitor_processes(self):
        last_pids = set()
        compilers = ["python.exe", "gcc.exe", "javac.exe", "java.exe", "python3", "python", "g++.exe"]
        while self.running:
            current_pids = set()
            try:
                for proc in psutil.process_iter(['pid', 'name']):
                    current_pids.add(proc.info['pid'])
                    if proc.info['pid'] not in last_pids:
                        name = proc.info['name']
                        if name and name.lower() in compilers:
                            self.log_event("compilation", {
                                "process": name,
                                "pid": proc.info['pid']
                            })
            except Exception:
                pass
            last_pids = current_pids
            time.sleep(3)

    def log_event(self, event_type, event_data, timestamp=None, source="auto"):
        if timestamp is None:
            timestamp = datetime.utcnow()
        if isinstance(timestamp, str):
            timestamp = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))

        event_record = {
            "session_id": self.session_id,
            "event_type": event_type,
            "event_data": event_data,
            "timestamp": timestamp,
            "source": source
        }
        self.events.append(event_record)
        
        if self.db and self._app_context:
            with self._app_context.app_context():
                db_event = TPEvent(
                    session_id=self.session_id,
                    event_type=event_type,
                    event_data=event_data,
                    timestamp=timestamp,
                    source=source
                )
                self.db.session.add(db_event)
                self.db.session.commit()

    def stop_tracking(self):
        self.running = False
        if self.observer:
            self.observer.stop()
            self.observer.join()
        return self.build_timeline()

    def build_timeline(self):
        sorted_events = sorted(self.events, key=lambda x: x['timestamp'])
        timeline = []
        for ev in sorted_events:
            icon = "📌"
            cat = "other"
            if ev['event_type'] == 'active_window':
                icon = "💻"
                cat = ev['event_data'].get('category', 'other')
                if cat == 'browser': icon = "🌐"
                elif cat == 'terminal': icon = "⚡"
            elif ev['event_type'] == 'file_modified':
                icon = "📝"
            elif ev['event_type'] == 'compilation':
                icon = "▷"
            
            timeline.append({
                "time": ev['timestamp'].isoformat(),
                "type": ev['event_type'],
                "data": ev['event_data'],
                "category": cat,
                "icon": icon
            })
        return timeline

    def detect_patterns(self):
        sorted_events = sorted(self.events, key=lambda x: x['timestamp'])
        if not sorted_events:
            return {}

        stagnation = []
        rapid_edits = []
        compile_loop = []
        research_phase = []

        last_action_time = sorted_events[0]['timestamp'] if sorted_events else datetime.utcnow()
        edit_times = []
        compile_times = []
        browser_start = None

        for ev in sorted_events:
            ts = ev['timestamp']
            
            if ev['event_type'] in ['file_modified', 'compilation']:
                if (ts - last_action_time).total_seconds() > 300:
                    stagnation.append({"start": last_action_time.isoformat(), "end": ts.isoformat()})
                last_action_time = ts

            if ev['event_type'] == 'file_modified':
                edit_times.append(ts)
                edit_times = [t for t in edit_times if (ts - t).total_seconds() <= 120]
                if len(edit_times) > 10:
                    rapid_edits.append(ts.isoformat())
                    edit_times = []

            if ev['event_type'] == 'compilation':
                compile_times.append(ts)
                compile_times = [t for t in compile_times if (ts - t).total_seconds() <= 300]
                if len(compile_times) > 3:
                    compile_loop.append(ts.isoformat())
                    compile_times = []

            if ev['event_type'] == 'active_window':
                cat = ev['event_data'].get('category')
                if cat == 'browser':
                    if not browser_start:
                        browser_start = ts
                else:
                    if browser_start and (ts - browser_start).total_seconds() > 180:
                        research_phase.append({"start": browser_start.isoformat(), "end": ts.isoformat()})
                    browser_start = None
                    
        return {
            "stagnation": stagnation,
            "rapid_edits": rapid_edits,
            "compile_loop": compile_loop,
            "research_phase": research_phase
        }

    def import_json_trace(self, json_data):
        try:
            items = json.loads(json_data)
            for item in items:
                time_str = item.get('time', datetime.utcnow().isoformat())
                if 'active_window' in item:
                    self.log_event("active_window", {"window": item['active_window'], "category": classify_window(item['active_window'])}, time_str, "imported")
                elif 'event' in item and 'file' in item:
                    self.log_event("file_modified", {"file": item['file'], "full_path": item.get('full_path', item['file'])}, time_str, "imported")
                elif 'process' in item:
                    self.log_event("compilation", {"process": item['process'], "pid": item.get('pid', 0)}, time_str, "imported")
        except Exception:
            pass
