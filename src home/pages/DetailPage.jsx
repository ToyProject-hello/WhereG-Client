import { useEffect, useState, useRef } from 'react';
import { LuCheck, LuChevronLeft, LuPencil, LuSave, LuTrash2, LuX } from 'react-icons/lu';
import { FaUserCircle } from 'react-icons/fa';
import {
  createComment,
  createReply,
  deleteComment,
  deleteReply,
  listComments,
} from '../../src/lib/commentsApi';

const getTimeAgo = (timeString) => {
  const now = new Date();
  let target = new Date(timeString);
  if (Number.isNaN(target.getTime())) {
    target = new Date();
  }
  const diff = Math.floor((now - target) / 1000);
  if (diff < 10) return '방금 전';
  if (diff < 60) return `${diff}초 전`;
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  if (diff < 2592000) return `${Math.floor(diff / 86400)}일 전`;
  return target.toLocaleDateString('ko-KR');
};

const escapeSelectorValue = (value) => CSS.escape(String(value));

const getPostEditForm = (post, isReport) => ({
  title: post?.title || '',
  place: post?.place || '',
  date: post?.date || '',
  description: isReport ? (post?.note || '') : (post?.feature || ''),
});

export default function DetailPage({
  type,
  onBack,
  post,
  onCommentAdded,
  onError,
  updatePost,
  deletePost,
  currentUser,
  isAdmin,
  onRequireLogin,
  focusTarget,
}) {

  const statusTimerRef = useRef(null);
  useEffect(() => {
    return () => {
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const isReport = type === 'reportDetail';
  const statusLabel = isReport ? '찾는중' : '보관중';
  const statusValue = post?.status || statusLabel;
  const badgeClass = statusValue === '완료'
    ? 'badgeCompleted'
    : statusValue === '보관중'
      ? 'badgeKeeping'
      : 'badgeSearching';
  const postType = isReport ? 'report' : 'claim';
  const descriptionKey = isReport ? 'note' : 'feature';
  const descriptionLabel = isReport ? '하고 싶은 말' : '특징';
  const placeLabel = isReport ? '분실 위치' : '찾은 위치';
  const dateLabel = isReport ? '분실 시간' : '제보 시간';
  const isPlaceholderPost = /^(report|claim)-\d+$/.test(String(post?.id || '')) && !post?.place && !post?.image;
  const postId = post?.id;

  const [comments, setComments] = useState([]);
  const [commentsStatus, setCommentsStatus] = useState('loading'); // loading | ready | error
  const [commentPending, setCommentPending] = useState(false);
  const commentTotal = comments.reduce((total, comment) => total + 1 + comment.replies.length, 0);

  const [commentText, setCommentText] = useState('');
  const [replyText, setReplyText] = useState({});
  const [replyOpen, setReplyOpen] = useState({});
  const [editStatus, setEditStatus] = useState(statusValue);
  const [statusSaved, setStatusSaved] = useState(false);
  const [postEditOpen, setPostEditOpen] = useState(false);
  const [postEditForm, setPostEditForm] = useState(() => getPostEditForm(post, isReport));

  const canEditPost = Boolean(currentUser && post?.id && !isPlaceholderPost && (currentUser === post?.author || isAdmin));
  const statusOptions = isReport ? ['찾는중', '완료'] : ['보관중', '완료'];
  const isPostFormReady = postEditForm.title.trim() && postEditForm.place.trim();

  useEffect(() => {
    if (!postId) return undefined;

    let ignore = false;
    listComments(postId)
      .then((items) => {
        if (ignore) return;
        setComments(items);
        setCommentsStatus('ready');
      })
      .catch((error) => {
        if (ignore) return;
        console.error('댓글 조회 실패:', error);
        setCommentsStatus('error');
      });

    return () => {
      ignore = true;
    };
  }, [postId]);

  useEffect(() => {
    if (!focusTarget || !post?.id || String(focusTarget.postId) !== String(post.id)) return undefined;

    let removeTimer = null;
    const timer = window.setTimeout(() => {
      const selector = focusTarget.replyId
        ? `[data-reply-id="${escapeSelectorValue(focusTarget.replyId)}"]`
        : focusTarget.commentId
          ? `[data-comment-id="${escapeSelectorValue(focusTarget.commentId)}"]`
          : '.commentSection';
      const element = document.querySelector(selector) || document.querySelector('.commentSection');
      if (!element) return;
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element.classList.add('commentFocusPulse');
      removeTimer = window.setTimeout(() => element.classList.remove('commentFocusPulse'), 1600);
    }, 120);

    return () => {
      window.clearTimeout(timer);
      if (removeTimer) window.clearTimeout(removeTimer);
    };
  }, [focusTarget, post?.id, commentTotal]);

  const handleSubmitKeyDown = (submit) => (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    submit();
  };

  const handleStatusSave = () => {
    if (!post?.id) return;
    if (!canEditPost) {
      onRequireLogin && onRequireLogin('수정 권한이 없습니다');
      return;
    }
    if (!editStatus || editStatus === statusValue) return;
    const updated = updatePost && updatePost(postType, post.id, { status: editStatus });
    if (updated) {
      setStatusSaved(true);
      if (statusTimerRef.current) {
        window.clearTimeout(statusTimerRef.current);
      }
      statusTimerRef.current = window.setTimeout(() => setStatusSaved(false), 1800);
    }
  };

  const handlePostEditSave = () => {
    if (!post?.id || !isPostFormReady) return;
    const updates = {
      title: postEditForm.title.trim(),
      place: postEditForm.place.trim(),
      date: postEditForm.date.trim() || post?.date,
      [descriptionKey]: postEditForm.description.trim(),
    };
    const updated = updatePost && updatePost(postType, post.id, updates);
    if (updated) setPostEditOpen(false);
  };

  const handlePostDelete = () => {
    if (!post?.id || !deletePost) return;
    const ok = window.confirm('게시물을 삭제할까요?');
    if (!ok) return;
    deletePost(postType, post.id);
  };

  const reloadComments = async () => {
    try {
      setComments(await listComments(postId));
      setCommentsStatus('ready');
    } catch (error) {
      console.error('댓글 조회 실패:', error);
      setCommentsStatus('error');
    }
  };

  // 서버에 반영한 뒤 목록을 다시 불러옵니다. 성공 여부를 반환합니다.
  const runCommentAction = async (action, fallbackMessage) => {
    if (commentPending) return false;
    setCommentPending(true);
    try {
      await action();
      await reloadComments();
      return true;
    } catch (error) {
      console.error(fallbackMessage, error);
      onError && onError(error?.response?.data?.message || fallbackMessage);
      return false;
    } finally {
      setCommentPending(false);
    }
  };

  const handleCommentSubmit = async () => {
    const text = commentText.trim();
    if (!text || !postId) return;
    if (!currentUser) {
      onRequireLogin && onRequireLogin('로그인 후 이용해주세요');
      return;
    }
    const ok = await runCommentAction(() => createComment(postId, text), '댓글 등록 중 오류가 발생했습니다');
    if (!ok) return;
    setCommentText('');
    onCommentAdded && onCommentAdded(postType, post, text);
  };

  const handleReplySubmit = async (comment) => {
    const text = (replyText[comment.id] || '').trim();
    if (!text) return;
    if (!currentUser) {
      onRequireLogin && onRequireLogin('로그인 후 이용해주세요');
      return;
    }
    const ok = await runCommentAction(() => createReply(comment.id, text), '답글 등록 중 오류가 발생했습니다');
    if (!ok) return;
    setReplyText((r) => ({ ...r, [comment.id]: '' }));
    setReplyOpen((r) => ({ ...r, [comment.id]: false }));
    onCommentAdded && onCommentAdded(postType, post, text, comment.author);
  };

  const handleCommentDelete = (commentId) => {
    if (!window.confirm('댓글을 삭제할까요? 달린 답글도 함께 삭제됩니다.')) return;
    runCommentAction(() => deleteComment(commentId), '댓글 삭제 중 오류가 발생했습니다');
  };

  const handleReplyDelete = (replyId) => {
    if (!window.confirm('답글을 삭제할까요?')) return;
    runCommentAction(() => deleteReply(replyId), '답글 삭제 중 오류가 발생했습니다');
  };

  // 서버가 답글을 한 단계만 허용하므로 답글에는 답글 버튼이 없습니다.
  const renderReplies = (replies) => {
    if (!replies.length) return null;

    return (
      <div className="replyList">
        {replies.map((reply) => (
          <div key={reply.id} className="replyItem" data-reply-id={reply.id}>
            <div className="replyAvatar">
              <FaUserCircle size={56} />
            </div>
            <div className="replyContent">
              <p className="commentName">
                {reply.author}
                {reply.author === post?.author && <span className="authorBadge">작성자</span>}
              </p>
              <p className="commentText">{reply.text}</p>
              <p className="commentTime">{getTimeAgo(reply.time)}</p>
              {currentUser === reply.author && (
                <div className="commentActions replyActionsInline">
                  <button type="button" className="textAction greyText" disabled={commentPending} onClick={() => handleReplyDelete(reply.id)}>삭제</button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="pageContent">
      <button type="button" className="backButton" onClick={onBack}>
        <LuChevronLeft size={18} /> 돌아가기
      </button>

      <div className="detailCard">
        <div className="detailHero">
          <div
            className="detailImage"
            style={post && post.image ? { backgroundImage: `url(${post.image})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
          />
          <div className="detailBody">
            <div className="detailTopLine">
              <span className={`detailStatus ${badgeClass}`}>{statusValue}</span>
              {canEditPost && !postEditOpen && (
                <div className="detailActions">
                  <button type="button" className="iconTextButton" onClick={() => setPostEditOpen(true)}>
                    <LuPencil size={16} /> 수정
                  </button>
                  <button type="button" className="iconTextButton dangerText" onClick={handlePostDelete}>
                    <LuTrash2 size={16} /> 삭제
                  </button>
                </div>
              )}
            </div>

            {postEditOpen ? (
              <div className="postEditPanel">
                <div className="postEditGrid">
                  <label className="formLabel">분실물 이름</label>
                  <input className="textInput" value={postEditForm.title} onChange={(e) => setPostEditForm((form) => ({ ...form, title: e.target.value }))} />

                  <label className="formLabel">{placeLabel}</label>
                  <input className="textInput" value={postEditForm.place} onChange={(e) => setPostEditForm((form) => ({ ...form, place: e.target.value }))} />

                  <label className="formLabel">{dateLabel}</label>
                  <input className="textInput" value={postEditForm.date} onChange={(e) => setPostEditForm((form) => ({ ...form, date: e.target.value }))} />

                  <label className="formLabel">{descriptionLabel}</label>
                  <textarea className="textArea" rows={3} value={postEditForm.description} onChange={(e) => setPostEditForm((form) => ({ ...form, description: e.target.value }))} />
                </div>
                <div className="postEditActions">
                  <button type="button" className="iconTextButton" onClick={() => { setPostEditOpen(false); setPostEditForm(getPostEditForm(post, isReport)); }}>
                    <LuX size={16} /> 취소
                  </button>
                  <button type="button" className={isPostFormReady ? 'iconTextButton primaryFilledButton' : 'iconTextButton disabledFilledButton'} onClick={handlePostEditSave}>
                    <LuSave size={16} /> 저장
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h2 className="detailTitle">{post?.title || '제목'}</h2>
                <div className="detailRows">
                  <div className="detailRow">
                    <p className="detailLabel">{placeLabel}</p>
                    <p className="detailValue">{post?.place || '내용'}</p>
                  </div>
                  <div className="detailRow">
                    <p className="detailLabel">{dateLabel}</p>
                    <p className="detailValue">{post?.date || '내용'}</p>
                  </div>
                  <div className="detailRow">
                    <p className="detailLabel">작성자</p>
                    <p className="detailValue">{post?.author || '내용'}</p>
                  </div>
                </div>
              </>
            )}

            {canEditPost && (
              <div className="statusEditRow">
                <span className="statusEditLabel">상태</span>
                <div className="statusSegment" role="group" aria-label="게시물 상태">
                  {statusOptions.map((status) => (
                    <button
                      key={status}
                      type="button"
                      className={`statusSegmentButton ${editStatus === status ? 'active' : ''}`}
                      onClick={() => setEditStatus(status)}
                    >
                      {status}
                    </button>
                  ))}
                </div>
                <button type="button" className="statusSaveButton" onClick={handleStatusSave} disabled={editStatus === statusValue}>
                  <LuCheck size={16} /> 상태 저장
                </button>
                {statusSaved && <span className="statusSavedText">저장됨</span>}
              </div>
            )}
          </div>
        </div>

        <div className="sectionDivider" />
        <div className="detailDescription">
          <h3>상세 설명</h3>
          <p className="descriptionNote">{post?.[descriptionKey] || '상세 설명이 없습니다.'}</p>
        </div>

        <div className="sectionDivider" />
        <div className="commentSection">
          <div className="commentHeader">댓글 ({commentTotal})</div>

          <div>
            <textarea className="textArea" rows={3} value={commentText} onChange={(e) => setCommentText(e.target.value)} onKeyDown={handleSubmitKeyDown(handleCommentSubmit)} placeholder="댓글을 입력해 주세요." />
            <div className="commentFormActions">
              <button type="button" className="textAction greyText" onClick={() => { setCommentText(''); }}>취소</button>
              <button type="button" className={commentText.trim() && !commentPending ? 'textAction primaryText' : 'textAction disabledText'} disabled={commentPending} onClick={handleCommentSubmit}>댓글 등록</button>
            </div>
          </div>

          {commentsStatus === 'loading' && <p className="commentTime">댓글을 불러오는 중...</p>}
          {commentsStatus === 'error' && (
            <div className="commentActions" role="alert">
              <span className="commentTime">댓글을 불러오지 못했습니다.</span>
              <button type="button" className="textAction primaryText" onClick={reloadComments}>다시 시도</button>
            </div>
          )}

          {comments.map((c) => (
            <div key={c.id} className="commentBlock">
              <div className="commentItem" data-comment-id={c.id}>
                <div className="commentAvatar">
                  <FaUserCircle size={56} />
                </div>
                <div className="commentContent">
                  <p className="commentName">
                    {c.author}
                    {c.author === post?.author && <span className="authorBadge">작성자</span>}
                  </p>
                  <p className="commentText">{c.text}</p>
                  <p className="commentTime">{getTimeAgo(c.time)}</p>
                  <div className="commentActions">
                    <button type="button" className="textAction primaryText" onClick={() => setReplyOpen((r) => ({ ...r, [c.id]: !r[c.id] }))}>답글</button>
                    {currentUser === c.author && (
                      <button type="button" className="textAction greyText" disabled={commentPending} onClick={() => handleCommentDelete(c.id)}>삭제</button>
                    )}
                  </div>

                  {replyOpen[c.id] && (
                    <div className="replyForm">
                      <textarea className="textArea" rows={2} value={replyText[c.id] || ''} onChange={(e) => setReplyText((r) => ({ ...r, [c.id]: e.target.value }))} onKeyDown={handleSubmitKeyDown(() => handleReplySubmit(c))} placeholder="답글을 입력해 주세요." />
                      <div className="commentFormActions replyFormActions">
                        <button type="button" className="textAction greyText" onClick={() => setReplyOpen((r) => ({ ...r, [c.id]: false }))}>취소</button>
                        <button type="button" className={replyText[c.id]?.trim() && !commentPending ? 'textAction primaryText' : 'textAction disabledText'} disabled={commentPending} onClick={() => handleReplySubmit(c)}>등록</button>
                      </div>
                    </div>
                  )}

                  {renderReplies(c.replies)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
