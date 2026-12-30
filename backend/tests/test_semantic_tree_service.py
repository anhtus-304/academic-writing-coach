import pytest
from services.semantic_tree_service import semantic_tree_service


def test_parse_html_to_tree():
    html = """
    <h1>Đề tài Nghiên cứu Khoa học</h1>
    <p>Đoạn dẫn nhập tổng quan.</p>
    <h2>CHƯƠNG 1: TỔNG QUAN</h2>
    <p>Nội dung chương 1.</p>
    <h3>1.1 Bối cảnh lý luận</h3>
    <p>Chi tiết bối cảnh lý luận.</p>
    <h3>1.2 Mục tiêu nghiên cứu</h3>
    <p>Mục tiêu cụ thể của đề tài.</p>
    <h2>CHƯƠNG 2: PHƯƠNG PHÁP</h2>
    <p>Phương pháp nghiên cứu thực nghiệm.</p>
    """
    tree = semantic_tree_service.parse_html_to_tree(html, root_title="Báo cáo")
    assert tree["root_title"] == "Báo cáo"
    # Root has h1 title node, which contains h2 chapters in subsections
    assert len(tree["sections"]) == 1
    root_node = tree["sections"][0]
    assert len(root_node["subsections"]) == 2

    # Check finding section by title
    c1 = semantic_tree_service.find_section(tree, "CHƯƠNG 1: TỔNG QUAN")
    assert c1 is not None
    assert c1["title"] == "CHƯƠNG 1: TỔNG QUAN"
    assert len(c1["subsections"]) == 2

    sub1 = semantic_tree_service.find_section(tree, "1.1 Bối cảnh lý luận")
    assert sub1 is not None
    assert sub1["level"] == 3


def test_patch_section_in_html():
    html = (
        "<h2>CHƯƠNG 1</h2><p>Đoạn cũ.</p>"
        "<h2>CHƯƠNG 2</h2><p>Nội dung 2.</p>"
    )
    tree = semantic_tree_service.parse_html_to_tree(html)
    sec1 = tree["sections"][0]
    sec1_id = sec1["section_id"]

    patched = semantic_tree_service.patch_section_in_html(
        full_html=html,
        target_section_id=sec1_id,
        new_content_html="<p>Đoạn mới đã sửa.</p>",
        action="replace",
    )
    assert "Đoạn mới đã sửa." in patched
    assert "Nội dung 2." in patched  # Chapter 2 preserved intact
