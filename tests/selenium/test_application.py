from __future__ import annotations

import os
import re
import signal
import socket
import subprocess
import tempfile
import time
import unittest
import urllib.error
import urllib.request
import uuid
from pathlib import Path

from selenium import webdriver
from selenium.common.exceptions import WebDriverException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait


REPO_ROOT = Path(__file__).resolve().parents[2]
WAIT_SECONDS = 20


def free_local_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1", 0))
        return int(listener.getsockname()[1])


class ApplicationUiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        qe_root = Path(os.environ.get("QE_OUTPUT_DIR", "/tmp/qe"))
        qe_root.mkdir(parents=True, exist_ok=True)
        cls.run_dir = Path(tempfile.mkdtemp(prefix="revolte-selenium-", dir=qe_root))
        cls.screenshot_dir = cls.run_dir / "screenshots"
        cls.screenshot_dir.mkdir()
        cls.port = free_local_port()
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        cls.db_path = cls.run_dir / "app.sqlite"
        cls.app_log_path = cls.run_dir / "app.log"
        cls.app_log = cls.app_log_path.open("w", encoding="utf-8")

        env = os.environ.copy()
        env.update(
            {
                "DATABASE_PATH": str(cls.db_path),
                "DEV_OTP": "1",
                "HOSTNAME": "127.0.0.1",
                "NEXT_TELEMETRY_DISABLED": "1",
            }
        )
        cls.server = subprocess.Popen(
            ["npm", "run", "dev", "--", "--hostname", "127.0.0.1", "--port", str(cls.port)],
            cwd=REPO_ROOT,
            env=env,
            stdout=cls.app_log,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
        try:
            cls.wait_for_server()
        except Exception:
            cls.stop_server()
            cls.app_log.close()
            raise

    @classmethod
    def wait_for_server(cls) -> None:
        deadline = time.monotonic() + 90
        target = f"{cls.base_url}/signup"
        while time.monotonic() < deadline:
            if cls.server.poll() is not None:
                cls.app_log.flush()
                raise RuntimeError(
                    f"Next.js server exited with {cls.server.returncode}; see {cls.app_log_path}"
                )
            try:
                with urllib.request.urlopen(target, timeout=2) as response:
                    if response.status == 200:
                        return
            except (urllib.error.URLError, TimeoutError, OSError):
                time.sleep(0.25)
        cls.stop_server()
        raise RuntimeError(f"Next.js server did not become ready; see {cls.app_log_path}")

    @classmethod
    def stop_server(cls) -> None:
        if getattr(cls, "server", None) and cls.server.poll() is None:
            try:
                os.killpg(cls.server.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            try:
                cls.server.wait(timeout=10)
            except subprocess.TimeoutExpired:
                try:
                    os.killpg(cls.server.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                cls.server.wait(timeout=10)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.stop_server()
        if getattr(cls, "app_log", None):
            cls.app_log.close()

    def setUp(self) -> None:
        options = webdriver.ChromeOptions()
        options.add_argument("--headless=new")
        options.add_argument("--no-sandbox")
        options.add_argument("--disable-dev-shm-usage")
        options.add_argument("--window-size=1365,1000")
        self.driver = webdriver.Chrome(options=options)
        self.driver.set_window_size(1365, 1000)
        self.wait = WebDriverWait(self.driver, WAIT_SECONDS)

    def tearDown(self) -> None:
        if getattr(self, "driver", None):
            screenshot = self.screenshot_dir / f"{self._testMethodName}.png"
            try:
                self.driver.save_screenshot(str(screenshot))
            except WebDriverException:
                pass
            self.driver.quit()

    @staticmethod
    def unique_suffix() -> str:
        return uuid.uuid4().hex[:10]

    def signup_owner(self) -> tuple[str, str]:
        suffix = self.unique_suffix()
        phone = f"+1555{uuid.uuid4().int % 10_000_000:07d}"
        password = "test-password-2026"
        self.driver.get(f"{self.base_url}/signup")
        self.driver.find_element(By.NAME, "workspaceName").send_keys(f"Workspace {suffix}")
        self.driver.find_element(By.NAME, "name").send_keys(f"Owner {suffix}")
        self.driver.find_element(By.NAME, "phone").send_keys(phone)
        self.driver.find_element(By.NAME, "password").send_keys(password)
        self.driver.find_element(By.XPATH, "//button[normalize-space()='Send code']").click()

        self.wait.until(EC.url_contains("/verify?purpose=signup"))
        notice = self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "p.notice"))
        ).text
        match = re.search(r"code is (\d{6})", notice)
        self.assertIsNotNone(match, "development signup code should be visible in this local test run")
        self.driver.find_element(By.NAME, "code").send_keys(match.group(1))
        self.driver.find_element(By.XPATH, "//button[normalize-space()='Create workspace']").click()
        self.wait.until(lambda driver: driver.current_url.rstrip("/").endswith("/projects"))
        self.wait.until(EC.text_to_be_present_in_element((By.TAG_NAME, "h1"), "Projects"))
        return phone, password

    def test_ac01_signup_verifies_code_and_allows_password_signin(self) -> None:
        phone, password = self.signup_owner()
        self.driver.find_element(By.XPATH, "//button[normalize-space()='Log out']").click()
        self.wait.until(lambda driver: driver.current_url.rstrip("/").endswith("/login"))
        self.driver.find_element(By.NAME, "phone").send_keys(phone)
        self.driver.find_element(By.NAME, "password").send_keys(password)
        self.driver.find_element(By.XPATH, "//button[normalize-space()='Sign in']").click()
        self.wait.until(lambda driver: driver.current_url.rstrip("/").endswith("/projects"))
        self.wait.until(EC.text_to_be_present_in_element((By.TAG_NAME, "h1"), "Projects"))

    def test_ac02_invalid_signup_phone_is_rejected(self) -> None:
        self.driver.get(f"{self.base_url}/signup")
        self.driver.find_element(By.NAME, "workspaceName").send_keys("Invalid phone test")
        self.driver.find_element(By.NAME, "name").send_keys("Test Owner")
        self.driver.find_element(By.NAME, "phone").send_keys("4155550100")
        self.driver.find_element(By.NAME, "password").send_keys("test-password-2026")
        self.driver.find_element(By.XPATH, "//button[normalize-space()='Send code']").click()
        alert = self.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "[role='alert']")))
        self.assertIn("Enter a valid mobile number", alert.text)
        self.assertIn("/signup", self.driver.current_url)

    def test_ac03_unauthenticated_staff_route_redirects_to_signin(self) -> None:
        self.driver.get(f"{self.base_url}/projects")
        self.wait.until(lambda driver: driver.current_url.rstrip("/").endswith("/login"))
        self.assertEqual("Sign in", self.driver.find_element(By.TAG_NAME, "h1").text)

    def test_ac04_project_creation_needs_an_active_client(self) -> None:
        self.signup_owner()
        self.driver.get(f"{self.base_url}/projects/new")
        self.wait.until(
            EC.text_to_be_present_in_element(
                (By.TAG_NAME, "body"), "Add an active client before creating a project."
            )
        )
        self.assertTrue(self.driver.find_element(By.LINK_TEXT, "New client").is_displayed())

    def test_ac05_client_project_and_task_lifecycle(self) -> None:
        self.signup_owner()
        suffix = self.unique_suffix()
        client_name = f"Client {suffix}"
        project_name = f"Project {suffix}"
        task_name = f"Task {suffix}"

        self.driver.find_element(By.LINK_TEXT, "Clients").click()
        self.wait.until(EC.element_to_be_clickable((By.LINK_TEXT, "New client"))).click()
        self.wait.until(EC.text_to_be_present_in_element((By.TAG_NAME, "h1"), "New client"))
        self.wait.until(EC.visibility_of_element_located((By.NAME, "name"))).send_keys(client_name)
        self.driver.find_element(By.NAME, "company").send_keys("Selenium Test Co")
        self.driver.find_element(By.NAME, "email").send_keys(f"{suffix}@example.test")
        self.driver.find_element(By.XPATH, "//button[normalize-space()='Create client']").click()
        self.wait.until(EC.text_to_be_present_in_element((By.TAG_NAME, "h1"), client_name))
        self.assertIn(client_name, self.driver.find_element(By.TAG_NAME, "body").text)

        self.driver.find_element(By.LINK_TEXT, "New project").click()
        client_select = Select(self.wait.until(EC.visibility_of_element_located((By.NAME, "clientId"))))
        self.assertEqual(client_name, client_select.first_selected_option.text)
        self.driver.find_element(By.NAME, "name").send_keys(project_name)
        self.driver.find_element(By.XPATH, "//button[normalize-space()='Create project']").click()
        self.wait.until(EC.text_to_be_present_in_element((By.TAG_NAME, "h1"), project_name))

        self.driver.find_element(By.NAME, "title").send_keys(task_name)
        self.driver.find_element(By.XPATH, "//button[normalize-space()='Add task']").click()
        task_cell = self.wait.until(
            EC.visibility_of_element_located(
                (By.XPATH, f"//td[normalize-space()='{task_name}']")
            )
        )
        self.assertEqual(task_name, task_cell.text)

        status = Select(
            self.driver.find_element(By.CSS_SELECTOR, f"select[aria-label='Status of {task_name}']")
        )
        status.select_by_value("done")
        self.driver.find_element(
            By.XPATH,
            f"//tr[.//td[normalize-space()='{task_name}']]//button[normalize-space()='Save']",
        ).click()
        self.wait.until(
            lambda driver: Select(
                driver.find_element(By.CSS_SELECTOR, f"select[aria-label='Status of {task_name}']")
            ).first_selected_option.get_attribute("value")
            == "done"
        )

        self.driver.find_element(By.LINK_TEXT, "Projects").click()
        progress = self.wait.until(
            EC.visibility_of_element_located(
                (By.XPATH, f"//tr[.//a[normalize-space()='{project_name}']]//td[last()]")
            )
        )
        self.assertEqual("1 of 1 done", progress.text)


if __name__ == "__main__":
    unittest.main(verbosity=2)
