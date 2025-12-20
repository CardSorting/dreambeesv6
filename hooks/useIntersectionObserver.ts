import { useEffect, useRef, useState } from 'react';

interface UseIntersectionObserverProps {
    threshold?: number | number[];
    root?: Element | Document | null;
    rootMargin?: string;
    dependencies?: any[];
}

export const useIntersectionObserver = ({
    threshold = 0.6,
    root = null,
    rootMargin = '0px',
    dependencies = []
}: UseIntersectionObserverProps = {}) => {
    const [activeIndex, setActiveIndex] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);
    const observerRef = useRef<IntersectionObserver | null>(null);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleIntersect = (entries: IntersectionObserverEntry[]) => {
            // Find the entry with the highest intersection ratio
            let maxRatio = 0;
            let targetIndex = -1;

            entries.forEach((entry) => {
                if (entry.isIntersecting && entry.intersectionRatio > maxRatio) {
                    const index = Number(entry.target.getAttribute('data-index'));
                    if (!isNaN(index)) {
                        maxRatio = entry.intersectionRatio;
                        targetIndex = index;
                    }
                }
            });

            if (targetIndex !== -1) {
                setActiveIndex(targetIndex);
            }
        };

        observerRef.current = new IntersectionObserver(handleIntersect, {
            root,
            rootMargin,
            threshold: typeof threshold === 'number' ? [0, threshold] : threshold,
        });

        // Observe all direct children
        const observeChildren = () => {
            if (!container || !observerRef.current) return;
            observerRef.current.disconnect();
            Array.from(container.children).forEach((child) => {
                observerRef.current?.observe(child);
            });
        };

        observeChildren();

        return () => {
            observerRef.current?.disconnect();
        };
    }, [root, rootMargin, threshold, ...dependencies]);
    // Re-run when dependencies change 
    // In Feed, 'videos' change triggers re-run usually. 
    // Optimization: Expose a method to re-observe if children change dynamically.

    return { containerRef, activeIndex, setActiveIndex };
};
