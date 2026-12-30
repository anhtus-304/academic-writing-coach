import pytest
from services.proposal_service import proposal_service


def test_build_proposal_section_level_diff():
    current_html = (
        "<h2>1. ĐẶT VẤN ĐỀ</h2><p>Đoạn dẫn nhập ban đầu.</p>"
        "<h2>2. PHƯƠNG PHÁP</h2><p>Phương pháp định lượng.</p>"
    )

    # User prompts AI to rewrite section 1
    composed_section1 = "<p>Đoạn dẫn nhập đã được nâng cấp học thuật sâu sắc hơn.</p>"

    proposal = proposal_service.build_proposal(
        job_id="test-job-sec-1",
        composed_content=composed_section1,
        current_content=current_html,
        current_version=1,
        target_type="document",
        target_section_id="sec-1",
    )

    assert proposal["target_section_id"] == "sec-1"
    tracked = proposal["tracked_html"]

    # Verify section 1 has diff markup
    assert "diff-del" in tracked
    assert "diff-ins" in tracked
    assert "Đoạn dẫn nhập ban đầu." in tracked
    assert "Đoạn dẫn nhập đã được nâng cấp" in tracked

    # Section 2 must remain completely intact without any diff marks
    assert "<h2>2. PHƯƠNG PHÁP</h2><p>Phương pháp định lượng.</p>" in tracked
    assert '<del class="diff-del' not in tracked.split("<h2>2. PHƯƠNG PHÁP</h2>")[1]

