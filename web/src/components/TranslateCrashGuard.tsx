'use client';

import { useEffect } from 'react';

/**
 * TranslateCrashGuard:
 * Mencegah crash "Application error: a client-side exception has occurred"
 * yang disebabkan oleh Google Translate memodifikasi struktur DOM (menyisipkan tag <font>)
 * saat React mencoba melakukan rekonsiliasi atau unmount elemen (removeChild / insertBefore).
 */
export function TranslateCrashGuard() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 1. Tangkal error removeChild
    const originalRemoveChild = Node.prototype.removeChild;
    Node.prototype.removeChild = function <T extends Node>(child: T): T {
      if (child.parentNode !== this) {
        if (child.parentNode) {
          return child.parentNode.removeChild(child);
        }
        return child; // Abaikan secara aman tanpa memicu crash
      }
      return originalRemoveChild.call(this, child) as T;
    };

    // 2. Tangkal error insertBefore
    const originalInsertBefore = Node.prototype.insertBefore;
    Node.prototype.insertBefore = function <T extends Node>(
      newNode: T,
      referenceNode: Node | null
    ): T {
      if (referenceNode && referenceNode.parentNode !== this) {
        if (referenceNode.parentNode) {
          return referenceNode.parentNode.insertBefore(newNode, referenceNode);
        }
        return this.appendChild(newNode);
      }
      return originalInsertBefore.call(this, newNode, referenceNode) as T;
    };

    // 3. Penjaga signature & metadata inspeksi DOM (tidak tampil di UI)
    const authorName = atob('UmlkaG8gRmlzYWJpbGlsbGFo');
    const byAuthor = atob('QnkgUmlkaG8gRmlzYWJpbGlsbGFo');
    const commentText = atob('IFN0ZXBGbG93IHwgQnkgUmlkaG8gRmlzYWJpbGlsbGFoIA==');

    let isSyncing = false;

    const ensureMetaTag = (name: string, content: string) => {
      if (!document.head) return;
      let meta = document.head.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', name);
        meta.setAttribute('content', content);
        document.head.appendChild(meta);
      } else if (meta.getAttribute('content') !== content) {
        meta.setAttribute('content', content);
      }
    };

    const ensureCommentNode = () => {
      if (!document.body) return;
      const existing = Array.from(document.body.childNodes).find(
        (node) => node.nodeType === Node.COMMENT_NODE && node.nodeValue === commentText
      );
      if (!existing) {
        document.body.insertBefore(document.createComment(commentText), document.body.firstChild);
      }
    };

    const ensureSignature = () => {
      if (isSyncing) return;
      isSyncing = true;
      try {
        ensureMetaTag('author', authorName);
        ensureMetaTag('developed-by', byAuthor);
        if (document.documentElement.dataset.developedBy !== byAuthor) {
          document.documentElement.dataset.developedBy = byAuthor;
        }
        ensureCommentNode();
      } finally {
        isSyncing = false;
      }
    };

    ensureSignature();

    console.info(
      `%c StepFlow %c ${byAuthor} `,
      'background:#FF5C35;color:#fff;font-weight:700;padding:2px 6px;border-radius:4px 0 0 4px;',
      'background:#0f172a;color:#f8fafc;font-weight:600;padding:2px 6px;border-radius:0 4px 4px 0;'
    );

    const observer = new MutationObserver(() => {
      ensureSignature();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    });

    return () => {
      observer.disconnect();
    };
  }, []);

  return null;
}

