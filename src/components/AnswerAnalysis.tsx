import React, { useEffect, useState } from 'react';
import { QuestionData } from '../data/types';

// ---------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------
interface BaseAnalysis {
  questionNumber: string;
  questionSource: string;
  answer: string;
  // 其余字段在不同题型中不完全一致，故使用索引签名
  [key: string]: any;
}

interface AnswerAnalysisProps {
  /**
   * 当前题目数组（同一题型，同一篇文章）
   */
  questions: QuestionData[];
  /**
   * 是否展示解析
   */
  show: boolean;
}

// ---------------------------------------------------------------------
// 工具函数
// ---------------------------------------------------------------------
const getAnalysisFile = (questionType: QuestionData['questionType']) => {
  switch (questionType) {
    case '七选五':
      return '/解析data/七选五解析结果.json';
    case '小标题题':
      return '/解析data/小标题题解析结果.json';
    case '排序题':
      return '/解析data/排序题详细解析.json';
    default:
      return '';
  }
};

// 简易折叠组件（避免引入 UI 框架）
const CollapseSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="collapse-section">
      <div className="collapse-header" onClick={() => setOpen(o => !o)}>
        {title}
      </div>
      {open && <div className="collapse-body">{children}</div>}
    </div>
  );
};

// ---------------------------------------------------------------------
// 主组件
// ---------------------------------------------------------------------
const AnswerAnalysis: React.FC<AnswerAnalysisProps> = ({ questions, show }) => {
  const [analysisData, setAnalysisData] = useState<BaseAnalysis[] | null>(null);
  const questionType = questions[0]?.questionType;

  useEffect(() => {
    if (!show) return;
    const file = getAnalysisFile(questionType);
    if (!file) return;

    // 仅当未加载时请求
    if (!analysisData) {
      fetch(file)
        .then(res => res.json())
        .then(setAnalysisData)
        .catch(err => console.error('加载解析数据失败', err));
    }
  }, [show, questionType, analysisData]);

  if (!show || !analysisData) return null;

  // 根据考试类型 + 年份决定匹配策略：
  // 对于英语（二）且在 overrideYears 列表中的年份，优先使用 questionSource 精确匹配，
  // 其余情况保持原有 questionNumber 匹配策略。
  const getAnalysisByNumber = (fullNum: string, qSource?: string) => {
    if (!analysisData) return undefined;

    const overrideYears = ['2024', '2023', '2019', '2017', '2014', '2012', '2011'];
    if (qSource) {
      const yearMatch = qSource.match(/(\d{4})/);
      const isEnglishTwo = qSource.includes('英语（二）');
      if (isEnglishTwo && yearMatch && overrideYears.includes(yearMatch[1])) {
        const bySrc = analysisData.find(a => a.questionSource === qSource);
        if (bySrc) return bySrc;
      }
    }

    return analysisData.find(a => a.questionNumber === fullNum);
  };

  return (
    <div className="detailed-analysis">
      <h4>详细解析</h4>
      {questions.map(q => {
        const fullNum = q.questionNumber;          // e.g. 201441
        const tailNum = fullNum.slice(-2);         // 41  用于展示
        const analysis = getAnalysisByNumber(fullNum, q.questionSource);
        if (!analysis) {
          return (
            <div key={q.questionNumber} className="analysis-item">
              <p>未找到 {q.questionNumber} 的解析数据。</p>
            </div>
          );
        }

        // 按题型渲染不同板块内容
        const renderSections = () => {
          switch (questionType) {
            case '七选五': {
              const {
                text,
                newWords,
                main,
                analysis: ana,
                matching,
                explanation,
                Distractors,
              } = analysis;
              return (
                <>
                  <CollapseSection title="文章内容填空">
                    <p>{text}</p>
                  </CollapseSection>
                  <CollapseSection title="生词">
                    <p>{newWords}</p>
                  </CollapseSection>
                  <CollapseSection title="文章内容分析">
                    <p>{main}</p>
                    <p>{ana}</p>
                  </CollapseSection>
                  <CollapseSection title="选项匹配">
                    <p>{matching}</p>
                  </CollapseSection>
                  <CollapseSection title="答案解析">
                    <p>{explanation}</p>
                    <p>{Distractors}</p>
                  </CollapseSection>
                </>
              );
            }
            case '小标题题': {
              const { NewWords, Matching, Explanation, Distractors, mainIdea, keySentence } = analysis;
              return (
                <>
                  <CollapseSection title="生词">
                    <p>{NewWords}</p>
                  </CollapseSection>
                  <CollapseSection title="关键句和选项匹配">
                    <p>{Matching}</p>
                  </CollapseSection>
                  <CollapseSection title="答案解析">
                    <p>{Explanation}</p>
                    <p>{Distractors}</p>
                  </CollapseSection>
                  <CollapseSection title="段落大意">
                    <p>{mainIdea}</p>
                  </CollapseSection>
                </>
              );
            }
            case '排序题': {
              const { NewWords, Matching, Explanation, Distractors } = analysis;
              return (
                <>
                  <CollapseSection title="生词">
                    <p>{NewWords}</p>
                  </CollapseSection>
                  <CollapseSection title="选项匹配">
                    <p>{Matching}</p>
                  </CollapseSection>
                  <CollapseSection title="答案解析">
                    <p>{Explanation}</p>
                    <p>{Distractors}</p>
                  </CollapseSection>
                </>
              );
            }
            default:
              return null;
          }
        };

        return (
          <div key={q.questionNumber} className="analysis-item">
            <strong>{tailNum}: {analysis.answer}</strong>
            {renderSections()}
          </div>
        );
      })}
    </div>
  );
};

export default AnswerAnalysis;


