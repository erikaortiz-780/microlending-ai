import { useEffect, useRef } from 'react';

const SECTION_ORDER = ['Finance', 'Community Directors', 'Program', 'Fundraising', 'Operations'];

export default function SlashCommandMenu({ commands, selectedIdx, onSelect }) {
  const itemRefs = useRef([]);

  useEffect(() => {
    itemRefs.current[selectedIdx]?.scrollIntoView({ block: 'nearest' });
  }, [selectedIdx]);

  if (commands.length === 0) {
    return (
      <div className="absolute bottom-full left-0 right-0 mb-2 bg-white border border-gray-200 rounded-xl shadow-lg z-50 max-h-72 overflow-y-auto">
        <div className="px-4 py-3 text-sm text-gray-400">No commands match</div>
      </div>
    );
  }

  // Group commands by section in defined order
  const grouped = SECTION_ORDER.reduce((acc, section) => {
    const cmds = commands.filter((c) => c.section === section);
    if (cmds.length > 0) acc.push({ section, cmds });
    return acc;
  }, []);

  // Build flat index list for selectedIdx alignment
  const flatList = commands;

  return (
    <div className="absolute bottom-full left-0 right-0 mb-2 bg-white border border-gray-200 rounded-xl shadow-lg z-50 max-h-72 overflow-y-auto">
      {grouped.map(({ section, cmds }) => (
        <div key={section}>
          <div className="sticky top-0 bg-gray-50 px-4 py-1.5 border-b border-gray-100">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-400">
              {section}
            </span>
          </div>
          {cmds.map((cmd) => {
            const flatIdx = flatList.indexOf(cmd);
            const isSelected = flatIdx === selectedIdx;
            return (
              <div
                key={cmd.id}
                ref={(el) => (itemRefs.current[flatIdx] = el)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onSelect(cmd)}
                className={`flex items-baseline gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-indigo-50 border-l-2 border-indigo-500'
                    : 'border-l-2 border-transparent hover:bg-gray-50'
                }`}
              >
                <span className="text-sm font-mono text-indigo-600 shrink-0">{cmd.name}</span>
                <span className="text-sm text-gray-500 truncate">{cmd.description}</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
