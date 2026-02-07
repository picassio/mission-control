/**
 * MarkdownViewer - Renders markdown content with syntax highlighting
 * 
 * Used for rendering comments that may contain markdown formatting
 * such as code blocks, lists, links, tables, etc.
 */

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "../lib/utils";

interface MarkdownViewerProps {
  content: string;
  className?: string;
}

export function MarkdownViewer({ content, className }: MarkdownViewerProps) {
  // Check if content looks like HTML (from rich text editor)
  const isHtml = content.startsWith("<") && content.includes("</");
  
  if (isHtml) {
    // Render HTML directly (from rich text editor)
    return (
      <div 
        className={cn("prose prose-invert prose-sm max-w-none break-words [&_pre]:overflow-x-auto [&_a]:break-all", className)}
        dangerouslySetInnerHTML={{ __html: content }}
      />
    );
  }

  // Render markdown with GFM (GitHub Flavored Markdown) support
  return (
    <div className={cn("markdown-content break-words min-w-0", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Headings
          h1: ({ children }) => (
            <h1 className="text-lg font-bold text-base-100 mt-4 mb-2 first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-base font-bold text-base-100 mt-3 mb-2 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-sm font-bold text-base-100 mt-2 mb-1 first:mt-0">
              {children}
            </h3>
          ),
          
          // Paragraphs
          p: ({ children }) => (
            <p className="text-base-300 mb-2 last:mb-0 leading-relaxed">
              {children}
            </p>
          ),
          
          // Lists
          ul: ({ children }) => (
            <ul className="list-disc list-inside text-base-300 mb-2 space-y-1 ml-2">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-inside text-base-300 mb-2 space-y-1 ml-2">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="text-base-300">{children}</li>
          ),
          
          // Tables (GFM)
          table: ({ children }) => (
            <div className="overflow-x-auto my-3">
              <table className="min-w-full border-collapse text-sm">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-base-800 border-b border-base-700">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-base-800">
              {children}
            </tbody>
          ),
          tr: ({ children }) => (
            <tr className="hover:bg-base-800/50 transition-colors">
              {children}
            </tr>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 text-left text-xs font-semibold text-base-200 uppercase tracking-wider">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 text-base-300">
              {children}
            </td>
          ),
          
          // Code
          code: ({ className, children, ...props }) => {
            const isInline = !className;
            if (isInline) {
              return (
                <code className="px-1.5 py-0.5 bg-base-800 text-accent-400 rounded text-[13px] font-mono">
                  {children}
                </code>
              );
            }
            // Code block
            return (
              <code
                className={cn(
                  "block p-3 bg-base-800 rounded-lg text-[13px] font-mono overflow-x-auto text-base-200",
                  className
                )}
                {...props}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre className="mb-2 last:mb-0 overflow-x-auto max-w-full">{children}</pre>
          ),
          
          // Links
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-400 underline hover:text-accent-300 transition-colors break-all"
            >
              {children}
            </a>
          ),
          
          // Blockquotes
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-accent-500 pl-3 py-1 my-2 text-base-400 italic">
              {children}
            </blockquote>
          ),
          
          // Horizontal rule
          hr: () => <hr className="border-base-700 my-4" />,
          
          // Strong/Bold
          strong: ({ children }) => (
            <strong className="font-semibold text-base-200">{children}</strong>
          ),
          
          // Emphasis/Italic
          em: ({ children }) => (
            <em className="italic text-base-300">{children}</em>
          ),
          
          // Strikethrough (GFM)
          del: ({ children }) => (
            <del className="line-through text-base-500">{children}</del>
          ),
          
          // Task lists (GFM)
          input: ({ checked }) => (
            <input
              type="checkbox"
              checked={checked}
              disabled
              className="mr-2 rounded border-base-600 bg-base-800 text-accent-500"
            />
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export default MarkdownViewer;
