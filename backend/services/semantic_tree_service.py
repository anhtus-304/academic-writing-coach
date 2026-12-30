"""SemanticTreeService — Extracts and manages the hierarchical semantic tree of documents.

Provides structured parsing of ProseMirror/Tiptap JSON or Semantic HTML into a
tree of Chapters, Sections, and Subsections. Enables AI agents to target, inspect,
add, update, or remove specific sections (target_section_id) without affecting other content.
"""

import logging
import re
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


def _clean_text(html_or_text: str) -> str:
    """Strip HTML tags and normalize whitespace."""
    if not html_or_text:
        return ""
    clean = re.sub(r"<[^>]+>", " ", html_or_text)
    return " ".join(clean.split())


def _word_count(text: str) -> int:
    return len(text.split()) if text else 0


class SemanticTreeService:
    """Service to parse, search, and patch hierarchical document trees."""

    def parse_html_to_tree(self, html: str, root_title: str = "") -> Dict[str, Any]:
        """Parse HTML string into a hierarchical semantic tree based on <h1>, <h2>, <h3> tags."""
        if not html or not html.strip():
            return {
                "root_title": root_title or "Tài liệu",
                "sections": [],
                "total_sections": 0,
            }

        # Match all headings and other blocks
        tag_pattern = re.compile(
            r"(<h[1-6][^>]*>.*?</h[1-6]>)",
            re.IGNORECASE | re.DOTALL,
        )

        parts = tag_pattern.split(html)
        # parts will alternate between non-headings and headings:
        # [pre-text, heading1, text1, heading2, text2, ...]

        raw_sections: List[Dict[str, Any]] = []
        lead_content = parts[0].strip() if parts else ""
        if lead_content:
            raw_sections.append({
                "level": 0,
                "title": "Mở đầu / Bối cảnh chung",
                "heading_html": "",
                "body_html": lead_content,
            })

        i = 1
        sec_counter = 0
        while i < len(parts):
            heading_html = parts[i]
            body_html = parts[i + 1] if (i + 1) < len(parts) else ""

            # Extract heading level
            level_match = re.search(r"<h([1-6])", heading_html, re.IGNORECASE)
            level = int(level_match.group(1)) if level_match else 2

            # Extract heading title
            title_text = _clean_text(heading_html)

            # Check if there is an id attribute in heading
            id_match = re.search(r'id=["\']([^"\']+)["\']', heading_html, re.IGNORECASE)
            custom_id = id_match.group(1) if id_match else None

            sec_counter += 1
            section_id = custom_id or f"sec-{sec_counter}"

            raw_sections.append({
                "section_id": section_id,
                "level": level,
                "title": title_text,
                "heading_html": heading_html,
                "body_html": body_html.strip(),
            })
            i += 2

        # Build hierarchical tree from linear raw_sections based on level
        root_nodes: List[Dict[str, Any]] = []
        stack: List[Dict[str, Any]] = []

        for sec in raw_sections:
            node: Dict[str, Any] = {
                "section_id": sec.get("section_id", "lead"),
                "level": sec["level"],
                "title": sec["title"],
                "heading_html": sec["heading_html"],
                "body_html": sec["body_html"],
                "content_html": (sec["heading_html"] + sec["body_html"]).strip(),
                "word_count": _word_count(_clean_text(sec["body_html"])),
                "subsections": [],
            }

            # If lead content without heading
            if sec["level"] == 0:
                root_nodes.append(node)
                continue

            # Pop stack until top has lower level number (higher hierarchy)
            while stack and stack[-1]["level"] >= sec["level"]:
                stack.pop()

            if not stack:
                root_nodes.append(node)
            else:
                stack[-1]["subsections"].append(node)

            stack.append(node)

        return {
            "root_title": root_title or "Tài liệu",
            "sections": root_nodes,
            "total_sections": sec_counter,
        }

    def parse_tiptap_json_to_tree(self, doc_json: Dict[str, Any], root_title: str = "") -> Dict[str, Any]:
        """Parse Tiptap flat JSON AST into hierarchical semantic tree."""
        if not doc_json or not isinstance(doc_json, dict):
            return {"root_title": root_title, "sections": [], "total_sections": 0}

        content_nodes = doc_json.get("content") or []
        if not isinstance(content_nodes, list):
            return {"root_title": root_title, "sections": [], "total_sections": 0}

        raw_sections: List[Dict[str, Any]] = []
        current_sec: Optional[Dict[str, Any]] = None
        sec_idx = 0

        for node in content_nodes:
            if not isinstance(node, dict):
                continue

            node_type = node.get("type")
            if node_type == "heading":
                attrs = node.get("attrs") or {}
                level = attrs.get("level", 2)
                node_id = attrs.get("id")

                # Extract text inside heading
                texts = []
                for inline in node.get("content") or []:
                    if isinstance(inline, dict) and inline.get("type") == "text":
                        texts.append(inline.get("text", ""))
                title = " ".join(texts).strip()

                sec_idx += 1
                section_id = node_id or f"sec-{sec_idx}"

                current_sec = {
                    "section_id": section_id,
                    "level": level,
                    "title": title,
                    "nodes": [node],
                }
                raw_sections.append(current_sec)
            else:
                if current_sec is not None:
                    current_sec["nodes"].append(node)
                else:
                    # Lead block
                    current_sec = {
                        "section_id": "lead",
                        "level": 0,
                        "title": "Mở đầu",
                        "nodes": [node],
                    }
                    raw_sections.append(current_sec)

        # Convert to hierarchy
        root_nodes: List[Dict[str, Any]] = []
        stack: List[Dict[str, Any]] = []

        for sec in raw_sections:
            node = {
                "section_id": sec["section_id"],
                "level": sec["level"],
                "title": sec["title"],
                "node_count": len(sec["nodes"]),
                "subsections": [],
            }

            if sec["level"] == 0:
                root_nodes.append(node)
                continue

            while stack and stack[-1]["level"] >= sec["level"]:
                stack.pop()

            if not stack:
                root_nodes.append(node)
            else:
                stack[-1]["subsections"].append(node)

            stack.append(node)

        return {
            "root_title": root_title,
            "sections": root_nodes,
            "total_sections": sec_idx,
        }

    def parse_document(self, content: Any, root_title: str = "") -> Dict[str, Any]:
        """Universal parser accepting StructuredDocument dict, HTML string, or Tiptap JSON."""
        if not content:
            return {"root_title": root_title, "sections": [], "total_sections": 0}

        if isinstance(content, dict):
            # Check for structured document format
            if content.get("format") == "tiptap-json" and "document" in content:
                # If html is also present, html parsing preserves rich formatting easily
                if content.get("html"):
                    return self.parse_html_to_tree(content["html"], root_title=root_title)
                return self.parse_tiptap_json_to_tree(content["document"], root_title=root_title)
            elif "html" in content and isinstance(content["html"], str):
                return self.parse_html_to_tree(content["html"], root_title=root_title)
            elif content.get("type") == "doc":
                return self.parse_tiptap_json_to_tree(content, root_title=root_title)

        if isinstance(content, str):
            return self.parse_html_to_tree(content, root_title=root_title)

        return {"root_title": root_title, "sections": [], "total_sections": 0}

    def find_section(self, tree: Dict[str, Any], section_id_or_title: str) -> Optional[Dict[str, Any]]:
        """Search tree recursively for a section matching ID or title."""
        if not section_id_or_title or not tree:
            return None

        target = section_id_or_title.strip().lower()

        def search_list(nodes: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
            for n in nodes:
                if n.get("section_id", "").lower() == target:
                    return n
                title = n.get("title", "").strip().lower()
                if title == target or (len(target) > 5 and target in title):
                    return n
                sub = search_list(n.get("subsections", []))
                if sub:
                    return sub
            return None

        return search_list(tree.get("sections", []))

    def format_tree_as_markdown_outline(self, tree: Dict[str, Any]) -> str:
        """Format semantic tree into Markdown outline text for LLM prompt context."""
        lines: List[str] = []
        if tree.get("root_title"):
            lines.append(f"# {tree['root_title']}\n")

        def traverse(nodes: List[Dict[str, Any]], depth: int = 0):
            for node in nodes:
                level = node.get("level", 2)
                prefix = "#" * max(2, min(level, 4))
                sec_id = node.get("section_id", "")
                title = node.get("title", "Mục")
                words = node.get("word_count", 0)
                word_info = f" (~{words} từ)" if words > 0 else ""
                lines.append(f"{prefix} [{sec_id}] {title}{word_info}")

                subs = node.get("subsections", [])
                if subs:
                    traverse(subs, depth + 1)

        traverse(tree.get("sections", []))
        return "\n".join(lines) if lines else "Tài liệu chưa có đề mục phân cấp."

    def patch_section_in_html(
        self,
        full_html: str,
        target_section_id: str,
        new_content_html: str,
        action: str = "replace",
    ) -> str:
        """Patch or update a specific section in the full HTML string.

        Actions:
          - 'replace': Replace target section's body with new_content_html.
          - 'insert_after': Insert new_content_html immediately after target section.
          - 'delete': Remove target section completely.
        """
        tree = self.parse_html_to_tree(full_html)
        target = self.find_section(tree, target_section_id)
        if not target:
            logger.warning("Target section %s not found for patching. Falling back to append.", target_section_id)
            if action == "delete":
                return full_html
            return full_html + "\n\n" + new_content_html

        old_heading = target.get("heading_html", "")
        old_body = target.get("body_html", "")
        old_full = target.get("content_html", "")

        if action == "delete":
            return full_html.replace(old_full, "", 1).strip()

        elif action == "insert_after":
            return full_html.replace(old_full, old_full + "\n" + new_content_html, 1)

        elif action == "replace":
            # If new content doesn't have heading and old has heading, keep heading
            has_heading = bool(re.search(r"<h[1-6]\b", new_content_html, re.IGNORECASE))
            if old_heading and not has_heading:
                replacement = old_heading + "\n" + new_content_html
            else:
                replacement = new_content_html

            if old_full in full_html:
                return full_html.replace(old_full, replacement, 1)
            elif old_body and old_body in full_html:
                return full_html.replace(old_body, new_content_html, 1)
            else:
                return full_html + "\n\n" + replacement

        return full_html


semantic_tree_service = SemanticTreeService()
