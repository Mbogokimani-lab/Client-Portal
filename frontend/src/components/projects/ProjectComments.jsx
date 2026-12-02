import React, { useEffect, useState } from 'react';
import { MessageCircle, Send, ThumbsUp } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

const ProjectComments = ({ projectId, comments, onCommentsChange }) => {
  const { user } = useAuth();
  const [projectComments, setProjectComments] = useState(comments || []);
  const [commentText, setCommentText] = useState('');
  const [replyText, setReplyText] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingReactionId, setPendingReactionId] = useState(null);

  useEffect(() => {
    setProjectComments(comments || []);
  }, [projectId, comments]);

  const applyUpdatedProject = (project) => {
    const updatedComments = project?.comments || [];
    setProjectComments(updatedComments);
    onCommentsChange?.(updatedComments);
  };

  const addComment = async (event) => {
    event.preventDefault();
    if (!commentText.trim()) return;

    try {
      setIsSubmitting(true);
      const response = await axios.post(`/api/projects/${projectId}/comments`, {
        content: commentText.trim()
      });
      applyUpdatedProject(response.data.project);
      setCommentText('');
      toast.success('Comment added');
    } catch (error) {
      console.error('Error adding project comment:', error);
      toast.error(error.response?.data?.message || 'Failed to add comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const addReply = async (event, commentId) => {
    event.preventDefault();
    if (!replyText.trim()) return;

    try {
      setIsSubmitting(true);
      const response = await axios.post(
        `/api/projects/${projectId}/comments/${commentId}/replies`,
        { content: replyText.trim() }
      );
      applyUpdatedProject(response.data.project);
      setReplyText('');
      setReplyingTo(null);
      toast.success('Reply added');
    } catch (error) {
      console.error('Error replying to project comment:', error);
      toast.error(error.response?.data?.message || 'Failed to add reply');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleLike = async (commentId) => {
    try {
      setPendingReactionId(commentId);
      const response = await axios.post(
        `/api/projects/${projectId}/comments/${commentId}/reactions`
      );
      applyUpdatedProject(response.data.project);
    } catch (error) {
      console.error('Error reacting to project comment:', error);
      toast.error(error.response?.data?.message || 'Failed to update reaction');
    } finally {
      setPendingReactionId(null);
    }
  };

  const currentUserId = String(user?._id || user?.id || '');

  return (
    <section className="space-y-4" aria-label="Project comments">
      <h3 className="text-lg font-semibold text-gray-900">Comments &amp; Updates</h3>

      {projectComments.length ? (
        <div className="space-y-4">
          {projectComments.map((comment, index) => {
            const commentId = comment._id || index;
            const reactions = comment.reactions || [];
            const hasLiked = reactions.some(
              reaction => String(reaction.user?._id || reaction.user) === currentUserId
            );

            return (
              <article key={commentId} className="rounded-lg border border-gray-200 p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-100">
                    <MessageCircle className="h-4 w-4 text-primary-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="font-medium text-gray-900">{comment.user?.name || 'Project member'}</p>
                      <time className="text-xs text-gray-500">
                        {new Date(comment.createdAt).toLocaleString()}
                      </time>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">{comment.content}</p>

                    <div className="mt-3 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => toggleLike(comment._id)}
                        disabled={!comment._id || pendingReactionId === commentId}
                        aria-pressed={hasLiked}
                        className={`inline-flex items-center gap-1 text-sm ${
                          hasLiked ? 'font-medium text-primary-700' : 'text-gray-500 hover:text-primary-700'
                        } disabled:cursor-not-allowed disabled:opacity-50`}
                      >
                        <ThumbsUp className="h-4 w-4" />
                        {hasLiked ? 'Liked' : 'Like'} ({reactions.filter(reaction => reaction.type === 'like').length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingTo(replyingTo === commentId ? null : commentId);
                          setReplyText('');
                        }}
                        className="text-sm text-gray-500 hover:text-primary-700"
                      >
                        Reply
                      </button>
                    </div>

                    {comment.replies?.length > 0 && (
                      <div className="mt-4 space-y-3 border-l-2 border-gray-100 pl-4">
                        {comment.replies.map((reply, replyIndex) => (
                          <div key={reply._id || replyIndex} className="min-w-0">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                              <p className="text-sm font-medium text-gray-800">{reply.user?.name || 'Project member'}</p>
                              <time className="text-xs text-gray-500">
                                {new Date(reply.createdAt).toLocaleString()}
                              </time>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">{reply.content}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {replyingTo === commentId && (
                      <form onSubmit={(event) => addReply(event, comment._id)} className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          maxLength={1000}
                          value={replyText}
                          onChange={(event) => setReplyText(event.target.value)}
                          placeholder="Write a reply..."
                          className="min-w-0 flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
                        />
                        <button
                          type="submit"
                          disabled={!replyText.trim() || isSubmitting}
                          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Send className="h-4 w-4" />
                          Reply
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="rounded-lg bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
          No comments yet. Start the conversation below.
        </p>
      )}

      <form onSubmit={addComment} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          maxLength={1000}
          value={commentText}
          onChange={(event) => setCommentText(event.target.value)}
          placeholder="Add a comment or question..."
          className="min-w-0 flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <button
          type="submit"
          disabled={!commentText.trim() || isSubmitting}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Send
        </button>
      </form>
    </section>
  );
};

export default ProjectComments;
