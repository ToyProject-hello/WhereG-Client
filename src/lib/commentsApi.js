import { api } from "./apiClient";

function mapComment(comment) {
  return {
    id: comment.id,
    author: comment.authorName || "작성자",
    text: comment.content || "",
    time: comment.createdAt,
    replies: mapComments(comment.replies),
  };
}

// 서버가 정렬 순서를 보장하지 않아 작성 순서(id)로 정렬합니다.
function mapComments(comments) {
  return (Array.isArray(comments) ? comments : [])
    .map(mapComment)
    .sort((a, b) => a.id - b.id);
}

/** 게시글의 댓글 목록. 답글은 각 댓글의 replies에 한 단계만 들어 있습니다. */
export async function listComments(postId) {
  const res = await api.get(`/api/v1/posts/${postId}/comments`);
  return mapComments(res.data);
}

export async function createComment(postId, content) {
  await api.post(`/api/v1/posts/${postId}/comments`, { content });
}

/** 댓글에만 답글을 달 수 있습니다. (답글의 답글은 서버가 400으로 거절) */
export async function createReply(commentId, content) {
  await api.post(`/api/v1/comments/${commentId}/replies`, { content });
}

/** 댓글을 삭제하면 달린 답글도 함께 삭제됩니다. */
export async function deleteComment(commentId) {
  await api.delete(`/api/v1/comments/${commentId}`);
}

export async function deleteReply(replyId) {
  await api.delete(`/api/v1/replies/${replyId}`);
}
