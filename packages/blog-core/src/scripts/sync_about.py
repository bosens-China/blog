import asyncio
import logging
import sys
from datetime import datetime
from pathlib import Path

# 与周刊脚本保持一致，允许通过根目录的 pnpm 命令独立运行。
sys.path.append(str(Path(__file__).resolve().parent.parent))

from config import settings
from logging_config import setup_logging
from services.github import GitHubService
from utils.json_file import read_json_object, write_json_if_changed

logger = logging.getLogger(__name__)


async def sync_about() -> None:
    """独立同步 GitHub Profile README，失败时保留已生成的简介。"""
    github_service = GitHubService()
    about_repo = f"{github_service.owner}/{github_service.owner}"
    output_file = Path(settings.OUTPUT_DIR) / "about.json"
    content = await github_service.fetch_file_content(about_repo, "README.md")

    if content is None:
        cached = read_json_object(output_file)
        if (
            cached is None
            or not isinstance(cached.get("content"), str)
            or not isinstance(cached.get("visible"), bool)
            or not isinstance(cached.get("updated_at"), str)
        ):
            raise RuntimeError(f"无法拉取 {about_repo} 的 README，且没有可用的 About 缓存")
        logger.warning(f"无法拉取 {about_repo} 的 README，保留现有 About 缓存")
        return

    about_data = {"content": content, "visible": bool(content.strip())}
    if write_json_if_changed(output_file, about_data, timestamp_key="updated_at", timestamp=str(datetime.now())):
        logger.info(f"个人简介已同步至 {output_file}")
    else:
        logger.info("个人简介无变化，保留原更新时间")


if __name__ == "__main__":
    setup_logging(module_name="about_sync")
    asyncio.run(sync_about())
