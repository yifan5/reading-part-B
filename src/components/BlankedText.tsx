import React from 'react';

interface BlankedTextProps {
  text: string;
}

/**
 * 渲染文本，并将文中的题号（如 (41) 或 （41））高亮显示。
 * @param text 输入的字符串
 * @returns 渲染后的React元素
 */
const BlankedText: React.FC<BlankedTextProps> = ({ text }) => {
  // 修正后的正则表达式，确保捕获完整的题号
  const highlightRegex = /(\(\d+\)|（\d+）)/g;

  const renderText = (inputText: string) => {
    // 使用正则表达式来分割，保留空行
    const lines = inputText.split(/\\n/g);

    return lines.map((line, lineIndex) => {
      // 使用修正后的正则表达式分割字符串
      const parts = line.split(highlightRegex);

      return (
        <React.Fragment key={lineIndex}>
          {parts.map((part, partIndex) => {
            // 使用一个不带/g的正则表达式进行测试，避免状态问题
            if (/(\(\d+\)|（\d+）)/.test(part)) {
              // 如果部分匹配高亮规则，则包裹span
              return (
                <span key={partIndex} className="highlighted-number">
                  {part}
                </span>
              );
            }
            // 否则直接返回文本
            return part;
          })}
          {/* 在每行（段落）后添加换行 */}
          {lineIndex < lines.length - 1 && <br />}
        </React.Fragment>
      );
    });
  };

  return <p className="article-content">{renderText(text)}</p>;
};

export default BlankedText;
