import pytest
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker

from database import Base
from services import project_service
from schemas.project_schemas import ProjectCreate


@pytest.fixture
async def async_test_session():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        yield session

    await engine.dispose()


@pytest.mark.asyncio
async def test_structured_document_save_and_retrieve(async_test_session: AsyncSession):
    user_id = "test-user-123"
    project_in = ProjectCreate(topic="Nghiên cứu kiến trúc Single-Instance Block")
    project = await project_service.create_project(async_test_session, user_id, project_in)

    structured_content = {
        "format": "tiptap-json",
        "schema_version": 1,
        "document": {
            "type": "doc",
            "content": [
                {
                    "type": "page",
                    "attrs": {"pageNumber": 1},
                    "content": [
                        {
                            "type": "paragraph",
                            "attrs": {"id": "node-1"},
                            "content": [{"type": "text", "text": "Đoạn văn mở đầu trang 1"}],
                        }
                    ],
                }
            ],
        },
        "html": "<div data-type=\"page\"><p>Đoạn văn mở đầu trang 1</p></div>",
    }

    # First save (creates version 1)
    doc = await project_service.save_project_document(
        async_test_session,
        project_id=project.id,
        user_id=user_id,
        content=structured_content,
        word_count=6,
    )
    assert doc is not None
    assert doc.version == 1
    assert doc.content["format"] == "tiptap-json"
    assert doc.content["schema_version"] == 1

    # Second save with correct base_version 1 (updates to version 2)
    doc2 = await project_service.save_project_document(
        async_test_session,
        project_id=project.id,
        user_id=user_id,
        content=structured_content,
        word_count=6,
        base_version=1,
    )
    assert doc2.version == 2

    # Third save with stale base_version (expect conflict ValueError)
    with pytest.raises(ValueError, match="revision conflict"):
        await project_service.save_project_document(
            async_test_session,
            project_id=project.id,
            user_id=user_id,
            content=structured_content,
            base_version=1,  # Stale, current is 2
        )


@pytest.mark.asyncio
async def test_legacy_html_compatibility(async_test_session: AsyncSession):
    user_id = "test-user-456"
    project_in = ProjectCreate(topic="Tài liệu cũ")
    project = await project_service.create_project(async_test_session, user_id, project_in)

    legacy_html = "<p>Nội dung bản thảo cũ từ HTML</p>"
    doc = await project_service.save_project_document(
        async_test_session,
        project_id=project.id,
        user_id=user_id,
        content=legacy_html,
    )
    assert doc is not None
    assert doc.content == {"html": legacy_html}

    retrieved = await project_service.get_project_document(
        async_test_session, project_id=project.id, user_id=user_id
    )
    assert retrieved is not None
    assert retrieved.content.get("html") == legacy_html
