import React from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

interface MarkdownViewProps {
  content: string;
  className?: string;
}

marked.setOptions({
  gfm: true,
  breaks: true,
});

export const MarkdownView: React.FC<MarkdownViewProps> = ({ content, className = '' }) => {
  const safeHtml = React.useMemo(() => {
    try {
      const html = marked.parse(content || '');
      const raw = typeof html === 'string' ? html : '';
      return DOMPurify.sanitize(raw, {
        USE_PROFILES: { html: true },
        FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
        FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus'],
      });
    } catch (e) {
      console.error('Markdown parse error:', e);
      return DOMPurify.sanitize(content || '');
    }
  }, [content]);

  return (
    <div
      className={`markdown-content text-xs leading-relaxed space-y-1.5 ${className}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};
