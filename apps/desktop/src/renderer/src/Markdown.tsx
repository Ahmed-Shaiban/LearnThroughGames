import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * Lesson text (Markdown from the pack) with react-markdown (ADR 0009): bold, italics,
 * lists, quotes, headings and GFM tables. Safe by default: raw HTML in the text is not
 * rendered. Links and images are shown as plain text, so pack content can never open a page
 * or load anything from the internet inside the app.
 */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        disallowedElements={['a', 'img']}
        unwrapDisallowed
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
