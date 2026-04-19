import React from 'react';

interface FormattedTextProps {
  text: string;
}

/**
 * 将字符串中的 \n 转换为 <br />
 * @param text 输入的字符串
 * @returns 包含<br />元素的React片段
 */
const FormattedText: React.FC<FormattedTextProps> = ({ text }) => {
  // 高亮 [A] [B] ... [G]
  const highlightLine = (line: string) => {
    return line.replace(/\[[A-G]\]/g, (match) => `<span class='orange-highlight'>${match}</span>`);
  };

  return (
    <>
      {text.split('\\n').map((line, index, array) => (
        <React.Fragment key={index}>
          <span
            dangerouslySetInnerHTML={{ __html: highlightLine(line) }}
          />
          {index < array.length - 1 && <br />}
        </React.Fragment>
      ))}
    </>
  );
};

export default FormattedText;
