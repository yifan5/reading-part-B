import React, { useState, useMemo } from 'react';
import { QuestionData, SevenFiveQuestion as SevenFiveQuestionType, SmallHeadingQuestion as SmallHeadingQuestionType, OrderingQuestion as OrderingQuestionType } from '../data/types';
import FormattedText from './FormattedText';
import BlankedText from './BlankedText';


// =================================================================
// 通用组件和辅助函数
// =================================================================

interface QuestionComponentProps<T> {
  data: T[];
}

const getOptionLetter = (option: string) => option.match(/\[([A-G])\]/)?.[1] || '';

// 新增：解析选项字符串为数组
const parseCandidateAnswers = (answers: string): string[] => {
    if (!answers || typeof answers !== 'string') return [];
    // 使用正则表达式匹配 [A]... [B]... 形式的选项
    return answers.match(/\[[A-G]\][^\[]*/g) || [];
};

// =================================================================
// 人名抽取辅助函数
// =================================================================
const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const extractPersonName = (questionStr: string): { personName: string | null, trimmed: string } => {
    if (!questionStr) return { personName: null, trimmed: questionStr };
    const match = questionStr.match(/Choose the best match for\s+(.+?)\s+from the list A-G/i);
    if (match) {
        const name = match[1].trim();
        return { personName: name, trimmed: name };
    }
    return { personName: null, trimmed: questionStr };
};

// 答案检查与反馈的通用逻辑
const useAnswerChecking = (data: QuestionData[]) => {
    const [userAnswers, setUserAnswers] = useState<{ [key: string]: string }>({});
    const [showResults, setShowResults] = useState(false);

    const handleSelectAnswer = (questionNum: string, option: string) => {
        if (showResults) return; // 查看答案后禁止修改
        setUserAnswers(prev => ({ ...prev, [questionNum]: option }));
    };

    const getAnswerClass = (questionNum: string, option: string) => {
        if (!showResults) {
            return userAnswers[questionNum] === option ? 'selected' : '';
        }
        // 修正答案匹配逻辑
        const correctAnswerObj = data.find(q => q.questionNumber.endsWith(questionNum));
        const correctAnswer = correctAnswerObj ? getOptionLetter(correctAnswerObj.answer) : '';

        if (userAnswers[questionNum] === option) {
            return option === correctAnswer ? 'correct' : 'incorrect';
        }
        if (option === correctAnswer) {
            return 'correct'; // 标出正确答案
        }
        return '';
    };
    
    const resetState = () => {
        setUserAnswers({});
        setShowResults(false);
    }

    return { userAnswers, showResults, handleSelectAnswer, setShowResults, getAnswerClass, resetState };
};


// =================================================================
// 通用折叠组件（保持稳定引用，防止展开状态因父组件刷新丢失）
// =================================================================
interface CollapseSectionProps {
    title: string;
    children: React.ReactNode;
    onOpen?: () => void;
    onClose?: () => void;
}

const CollapseSection: React.FC<CollapseSectionProps> = React.memo(({ title, children, onOpen, onClose }) => {
    const [open, setOpen] = React.useState(false);
    const toggle = () => {
        setOpen(prev => {
            const next = !prev;
            if (!prev && next && onOpen) onOpen();
            if (prev && !next && onClose) onClose();
            return next;
        });
    };
    return (
        <div className="collapse-section">
            <div className="collapse-header" onClick={toggle}>
                {title}
            </div>
            {open && <div className="collapse-body">{children}</div>}
        </div>
    );
});
CollapseSection.displayName = 'CollapseSection';

// =================================================================
// 解析组件（整合详细解析）
interface ExplanationProps {
  questions: QuestionData[];
  show: boolean;
  originalText: string;
  questionType: QuestionData['questionType'];
  onUpdateArticle?: (html: string) => void;
  currentHtml?: string;   // 当前已经渲染的文章 HTML，用于叠加高亮
}

const Explanation: React.FC<ExplanationProps> = ({ questions, show, originalText, questionType, onUpdateArticle, currentHtml }) => {
    const [analysisData, setAnalysisData] = React.useState<any[] | null>(null);
    // 控制每题解析展开状态
    const [openMap, setOpenMap] = React.useState<Record<string, boolean>>({});
    // -----------------------------------------------------------------
    // 仅针对“小标题题”高亮叠加控制
    // -----------------------------------------------------------------
    const [activeQuestion, setActiveQuestion] = React.useState<any | null>(null); // 当前正在高亮的题目对象
    const [highlightFlags, setHighlightFlags] = React.useState<{ newWords: boolean; keySentence: boolean }>({ newWords: false, keySentence: false });

    // 生成带高亮的文章 HTML（仅用于小标题题）
    const generateHighlightedHtml = (questionObj: any, analysis: any, flags: { newWords: boolean; keySentence: boolean }): string => {
        // 开始构造 HTML（暂不处理题号，防止干扰后续句子匹配）
        let html = originalText.replace(/\\n/g, '\n');

        // 人名高亮（始终存在）
        if (questionObj?.personName) {
            const escaped = escapeRegExp(questionObj.personName);
            const regex = new RegExp(escaped, 'gi');
            html = html.replace(regex, (m) => `<span class='orange-highlight'><strong>${m}</strong></span>`);
        }

        // 工具：将文本标准化为 token 数组
        const normalizeToTokens = (str: string): string[] => {
            if (!str) return [];
            return str
                .toLowerCase()
                .replace(/[“”]/g, '"')
                .replace(/[‘’]/g, "'")
                .replace(/\\n/g, ' ')
                .replace(/[^a-z0-9'\s]/gi, ' ') // 仅保留字母数字撇号，其他转空格
                .split(/\s+/)
                .filter(Boolean);
        };

        // 在原文中寻找与 keySentence token 重叠度 >= 0.8 的句子
        const findBestMatchingSentence = (keySent: string): string | null => {
            if (!keySent) return null;
            const keyTokens = normalizeToTokens(keySent);
            if (keyTokens.length === 0) return null;

            // 按句子分割原文（使用替换后的 \n 版）
            const plain = originalText.replace(/\\n/g, '\n');
            const sentenceCandidates = plain.split(/(?<=[.!?])\s+|\n+/);
            let bestRatio = 0;
            let bestSentence: string | null = null;

            sentenceCandidates.forEach(raw => {
                const tokens = normalizeToTokens(raw);
                if (tokens.length === 0) return;
                let common = 0;
                keyTokens.forEach(t => {
                    if (tokens.includes(t)) common++;
                });
                const ratio = common / keyTokens.length;
                if (ratio > bestRatio) {
                    bestRatio = ratio;
                    bestSentence = raw;
                }
            });
            return bestRatio >= 0.8 ? (bestSentence ?? null) : null;
        };

        const findMatchingForKeySentence = (keySent: string): string | null => {
            // 先尝试整体匹配
            const direct = findBestMatchingSentence(keySent);
            if (direct) return direct;

            // 若失败，拆分 keySent 成子句再匹配
            const subSentences = keySent.split(/(?<=[.!?])\s+/);
            for (const sub of subSentences) {
                const trimmed = sub.trim();
                if (trimmed.split(' ').length < 4) continue; // 太短跳过
                const found = findBestMatchingSentence(trimmed);
                if (found) return found;
            }
            return null;
        };
 
        // 关键句高亮
        if (flags.keySentence && analysis?.keySentence) {
            const cleaned = preprocessKeySentence(analysis.keySentence);
            const matchedSentence = findMatchingForKeySentence(cleaned);
            if (matchedSentence) {
                const escaped = escapeRegExp(matchedSentence.trim());
                const regex = new RegExp(escaped, 'i'); // 仅首个匹配
                html = html.replace(regex, (m) => `<span class='orange-highlight'><strong>${m}</strong></span>`);
            }
        }

        // 生词高亮（后置，保证覆盖关键句中的重叠部分）
        if (flags.newWords && analysis?.NewWords) {
            const words = parseNewWords(analysis.NewWords);
            // 为了兼容 captivity/captive/captives 等派生形式，
            // 这里做一个非常简易的“词干化”：当单词长度 > 5 时，
            // 删除最后 2 个字母后再做前缀匹配，这样能覆盖最常见的名词/形容词变形，
            // 同时尽量避免过度匹配（如 cap -> captain）。
            const buildPattern = (w: string) => {
                const stem = w.length > 5 ? w.slice(0, -2) : w; // 简易词干
                return `\\b${escapeRegExp(stem)}\\w*\\b`;
            };

            words.forEach(word => {
                const regex = new RegExp(buildPattern(word), 'gi');
                html = html.replace(regex, (m) => `<span class='red-highlight'><strong>${m}</strong></span>`);
            });
            html = html.replace(/\[[A-G]\]/g, (m) => `<span class='orange-highlight'>${m}</span>`);
            onUpdateArticle && onUpdateArticle(html);
        }

        // 最后再应用题号高亮，避免影响关键句匹配
        html = applyNumberHighlight(html);

        return html;
    };

    // -----------------------------------------------------------------
    // 辅助：清理 keySentence 中文翻译（去除“（……）”及其后内容）
    // 使用 function 声明，可被上方代码提前调用
    function preprocessKeySentence(s: string): string {
        if (!s) return s;
        const idx = s.indexOf('（');
        return idx !== -1 ? s.slice(0, idx).trim() : s.trim();
    }


    // 高亮题号，如 (41) 或 （41）
    const applyNumberHighlight = (input: string): string => {
        if (!input) return input;
        return input.replace(/(\(\d+\)|（\d+）)/g, (match) => {
            // 避免重复包裹
            if (/<span[^>]*class=['\"]highlighted-number['\"]/i.test(match)) {
                return match;
            }
            return `<span class='highlighted-number'>${match}</span>`;
        });
    };


    // 使用 props 中的 questionType 参数即可

    const getAnalysisFile = (type: QuestionData['questionType']) => {
        switch (type) {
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

    React.useEffect(() => {
        if (!show) return;
        if (analysisData) return; // 已加载
        const file = getAnalysisFile(questionType);
        if (!file) return;
        fetch(file)
            .then(res => res.json())
            .then(setAnalysisData)
            .catch(err => console.error('解析数据加载失败', err));
    }, [show, questionType, analysisData]);

    // 当 activeQuestion 或高亮标记变化时，重新渲染文章（仅针对小标题题）
    React.useEffect(() => {
        if (questionType !== '小标题题') return;
        if (!activeQuestion) return;
        const ana = findAnalysis(activeQuestion);
        if (!ana) return;
        const html = generateHighlightedHtml(activeQuestion, ana, highlightFlags);
        onUpdateArticle && onUpdateArticle(html);
    }, [activeQuestion, highlightFlags]);

    if (!show) return null;



    // 获取对应题号的解析：同时比对 questionSource，防止英语（一）/（二）编号冲突
    const findAnalysis = (q: QuestionData) => {
        if (!analysisData) return undefined;

        // -----------------------------------------------------------------
        // 针对英语（二）且属于指定年份的数据，优先用 questionSource 精确匹配，
        // 以避免英语（一）/（二）共用同一 questionNumber 导致的串档问题。
        // -----------------------------------------------------------------
        const overrideYears = ['2024', '2023', '2019', '2017', '2014', '2012', '2011'];
        const src = q.questionSource || '';
        const yearMatch = src.match(/(\d{4})/);
        const isEnglishTwo = src.includes('英语（二）');
        if (isEnglishTwo && yearMatch && overrideYears.includes(yearMatch[1])) {
            const bySource = analysisData.find((a: any) => a.questionSource === src);
            if (bySource) return bySource;
        }

        // 默认回退：仍按 questionNumber 唯一匹配
        return analysisData.find((a: any) => a.questionNumber === q.questionNumber);
    };

    const buildFilledArticle = (question: any) => {
        // 仅用于七选五，高亮对应空并保持原始段落换行
        const num = question.questionNumber.slice(-2);
        // 将原文中的字面 "\n" 转换为真正换行符，便于后续按 CSS white-space 处理
        const original = originalText.replace(/\\n/g, '\n');
        if (!original) return;
        const letter = question.answer.match(/\[([A-G])\]/)?.[1] || '';
        const candidateMatch = question.candidateAnswers.match(new RegExp(`\\[${letter}\\]([^\\[]+)`));
        if (!candidateMatch) return;
        const sentence = candidateMatch[1].trim();

        // 用正则替换目标括号，将括号及选项句子整体高亮
        const pattern = new RegExp(`(\\(${num}\\)|（${num}）)`);
        let replaced = original.replace(pattern, (match) => `<strong class='orange-highlight'>${match} [${letter}] ${sentence}</strong>`);
        // 补充题号高亮，避免覆盖
        replaced = applyNumberHighlight(replaced);
        // 直接使用换行符；由 CSS white-space: pre-line 保留段落
        onUpdateArticle && onUpdateArticle(replaced);
    };

    // 针对人名匹配题：将文章中的人名全部高亮
    const buildNameHighlight = (personName: string) => {
        if (!personName) return;
        // 若已有渲染内容则在其基础上叠加；否则从原文生成并补题号高亮
        const baseHtml = (currentHtml && currentHtml.trim().length > 0)
            ? currentHtml!
            : applyNumberHighlight(originalText.replace(/\\n/g, '\n'));
        const escaped = escapeRegExp(personName);
        const regex = new RegExp(escaped, 'gi');
        const replaced = baseHtml.replace(regex, (match) => `<span class='orange-highlight'><strong>${match}</strong></span>`);
        onUpdateArticle && onUpdateArticle(replaced);
    };

    // 生词列表解析：提取英文单词列表
    const parseNewWords = (str: string): string[] => {
        if (!str) return [];
        return str
            .split(/[；;，,]/)
            .map(part => part.trim().split(/\s+/)[0])
            .filter(word => /^[A-Za-z-]+$/.test(word));
    };

    // 在文章中高亮生词
    const buildNewWordsHighlight = (wordsStr: string) => {
        if (!wordsStr) return;
        const words = parseNewWords(wordsStr);
        if (words.length === 0) return;
        const baseHtml = (currentHtml && currentHtml.trim().length > 0)
            ? currentHtml!
            : applyNumberHighlight(originalText.replace(/\\n/g, '\n'));
        let replaced = baseHtml;
        const buildPattern = (w: string) => {
            const stem = w.length > 5 ? w.slice(0, -2) : w;
            return `\\b${escapeRegExp(stem)}\\w*\\b`;
        };

        words.forEach(word => {
            const regex = new RegExp(buildPattern(word), 'gi');
            replaced = replaced.replace(regex, (m) => `<span class='red-highlight'><strong>${m}</strong></span>`);
        });
        // 保持 [A]-[G] 高亮不变
        replaced = replaced.replace(/\[[A-G]\]/g, (m) => `<span class='orange-highlight'>${m}</span>`);
        onUpdateArticle && onUpdateArticle(replaced);
    };

    const clearArticle = () => { onUpdateArticle && onUpdateArticle(''); };

    const renderDetailSections = (analysis: any, questionObj: any) => {
        switch (questionType) {
            case '七选五': {
                const { text, newWords: newWordsLower, NewWords: newWordsUpper, main, analysis: ana, matching, explanation, Distractors } = analysis;
                const newWords = newWordsLower || newWordsUpper;
                return (
                    <>
                        
                        <CollapseSection title="生词" onOpen={() => buildNewWordsHighlight(newWords)} onClose={clearArticle}><p>{newWords}</p></CollapseSection>
                        <CollapseSection title="文章内容分析">
                            <p>{main}</p>
                            <p>{ana}</p>
                        </CollapseSection>
                        {
                        (() => {
                            const processedMatching = (matching || '').replace(
                                /\[([A-G])\]\s*([^\[]+)/g,
                                (_m: string, letter: string, txt: string) => `[${letter}] <strong>${txt.trim()}</strong>`
                            );
                            return (
                                <CollapseSection title="选项匹配">
                                    <p dangerouslySetInnerHTML={{ __html: processedMatching }} />
                                </CollapseSection>
                            );
                        })()
                        }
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
                        <CollapseSection
                            title="生词"
                            onOpen={() => setHighlightFlags(prev => ({ ...prev, newWords: true }))}
                            onClose={() => setHighlightFlags(prev => ({ ...prev, newWords: false }))}
                        >
                            <p>{NewWords}</p>
                        </CollapseSection>

                        <CollapseSection
                            title="关键句和选项匹配"
                            onOpen={() => setHighlightFlags(prev => ({ ...prev, keySentence: true }))}
                            onClose={() => setHighlightFlags(prev => ({ ...prev, keySentence: false }))}
                        >
                            <p dangerouslySetInnerHTML={{ __html: Matching }} />
                        </CollapseSection>
                        <CollapseSection title="答案解析">
                            <p>{Explanation}</p>
                            <p>{Distractors}</p>
                        </CollapseSection>
                        <CollapseSection title="段落大意"><p>{mainIdea}</p></CollapseSection>
                    </>
                );
            }
            case '排序题': {
                const { NewWords, Matching, Explanation, Distractors } = analysis;
                return (
                    <>
                        <CollapseSection title="生词" onOpen={() => buildNewWordsHighlight(NewWords)} onClose={clearArticle}><p>{NewWords}</p></CollapseSection>
                        <CollapseSection title="选项匹配"><p>{Matching}</p></CollapseSection>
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

    const emitUpdate = (html: string) => {
        if (onUpdateArticle) onUpdateArticle(html);
    };

    const toggleItem = (questionObj: any) => {
        const id = questionObj.questionNumber;
        setOpenMap(prev => {
            const nextState = !prev[id];

            // ======================== 七选五逻辑 ========================
            if (questionType === '七选五') {
                if (nextState) {
                    buildFilledArticle(questionObj);
                } else {
                    clearArticle();
                }
            }

            // ======================== 小标题题逻辑 ========================
            if (questionType === '小标题题') {
                if (nextState) {
                    // 切换到当前题目并初始化高亮（仅人名）
                    setActiveQuestion(questionObj);
                    setHighlightFlags({ newWords: false, keySentence: false });
                } else {
                    // 收起本题解析，如果正是当前高亮题，则清空
                    if (activeQuestion?.questionNumber === id) {
                        setActiveQuestion(null);
                        setHighlightFlags({ newWords: false, keySentence: false });
                        clearArticle();
                    }
                }
            }

            // 其它题型（如排序题）保持原逻辑：仅在展开时不处理高亮

            return { ...prev, [id]: nextState };
        });
    };


    return (
        <div className="explanation-section">
            <h4>答案与解析</h4>
            {questions.map(q => {
                const analysis = findAnalysis(q);
                return (
                    <div key={q.questionNumber} className="explanation-item">
                        <div style={{display:'flex', alignItems:'center', justifyContent:'space-between'}}>
                            <strong>{q.questionNumber.slice(-2)}: {q.answer}</strong>
                            <button className="analysis-toggle" onClick={() => toggleItem(q)}>
                                {openMap[q.questionNumber] ? '收起解析' : '查看解析'}
                            </button>
                        </div>
                        {openMap[q.questionNumber] && analysis ? (
                            renderDetailSections(analysis, q)
                        ) : null}
                    </div>
                );
            })}
        </div>
    );
};


// =================================================================
// 具体题型组件
// =================================================================

// 5.1 七选五
const SevenFiveQuestionComponent: React.FC<QuestionComponentProps<SevenFiveQuestionType>> = ({ data }) => {
    const originalText = data[0]?.fullText || '';
    const [articleHtml, setArticleHtml] = React.useState<string>('');
    const questionNumbers = data.map(q => q.questionNumber.slice(-2));
    const { userAnswers, showResults, handleSelectAnswer, setShowResults, getAnswerClass, resetState } = useAnswerChecking(data);
    const options = useMemo(() => parseCandidateAnswers(data[0]?.candidateAnswers), [data]);

    React.useEffect(() => {
        resetState();
    }, [data]);

    // 使用第一题的 fullText 作为全文
    const fullText = data[0]?.fullText || '';

    return (
        <div className='question-container'>
            <div className='left-panel'>
                <h3>文章内容</h3>
                <div className='source-info'>{data[0].questionSource}</div>
                <div className='full-text'>
                    {articleHtml ? (
                        <div dangerouslySetInnerHTML={{ __html: articleHtml }} className="article-content" />
                    ) : (
                        <BlankedText text={fullText} />
                    )}
                </div>
            </div>
            <div className='right-panel'>
                <h3>作答部分</h3>
                {/* 对于被覆盖显示为“七选五”的小标题题，需要在作答区域呈现题干和选项 */}
                <div className='candidate-answers'>
                    {options.map((answer, index) => (
                        <div key={index} className='answer-option'>{answer}</div>
                    ))}
                </div>
                <div className='user-answers'>
                    {data.map(q => {
                        const qNum = q.questionNumber.slice(-2);
                        const isSmallHeadingOverride = (q as any).questionType === '小标题题';
                        return (
                            <div key={q.questionNumber} className={`answer-row ${isSmallHeadingOverride ? 'vertical' : ''}`}>
                                {isSmallHeadingOverride ? (
                                    <>
                                        {/* 仅显示题干 */}
                                        <p className='question-prompt'>{q.question}</p>
                                    </>
                                ) : (
                                    <span className='question-number'>{qNum}</span>
                                )}
                                <div className='options-group'>
                                    {options.map(opt => {
                                        const optionLetter = getOptionLetter(opt);
                                        return (
                                            <button
                                                key={optionLetter}
                                                className={getAnswerClass(qNum, optionLetter)}
                                                onClick={() => handleSelectAnswer(qNum, optionLetter)}
                                            >
                                                {optionLetter}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
                <button className='check-btn' onClick={() => setShowResults(true)}>查看答案和解析</button>
                <Explanation questions={data} show={showResults} originalText={fullText} questionType={data[0].questionType} onUpdateArticle={setArticleHtml} currentHtml={articleHtml} />
            </div>
        </div>
    );
};

// 5.2 小标题题
const SmallHeadingQuestionComponent: React.FC<QuestionComponentProps<SmallHeadingQuestionType>> = ({ data }) => {
    const [articleHtml, setArticleHtml] = React.useState<string>('');
    const { userAnswers, showResults, handleSelectAnswer, setShowResults, getAnswerClass, resetState } = useAnswerChecking(data);
    const options = useMemo(() => parseCandidateAnswers(data[0]?.candidateAnswers), [data]);
    
    React.useEffect(() => {
        resetState();
    }, [data]);

    // 使用第一题的 fullText 作为全文
    const fullText = data[0]?.fullText || '';

    return (
        <div className='question-container'>
            <div className='left-panel'>
                <h3>文章内容</h3>
                <div className='source-info'>{data[0].questionSource}</div>
                <div className='full-text'>
                    {articleHtml ? (
                        <div dangerouslySetInnerHTML={{ __html: articleHtml }} className="article-content" />
                    ) : (
                        <BlankedText text={fullText} />
                    )}
                </div>
            </div>
            <div className='right-panel'>
                 <h3>作答部分</h3>
                <div className='candidate-answers'>
                    {options.map((answer, index) => (
                        <div key={index} className='answer-option'>{answer}</div>
                    ))}
                </div>
                <div className='user-answers'>
                    {data.map(q => (
                        <div key={q.questionNumber} className='answer-row vertical'>
                            <p className='question-prompt'>{q.questionNumber.slice(-2)}. {q.question}</p>
                            <div className='options-group'>
                                {options.map(opt => {
                                    const optionLetter = getOptionLetter(opt);
                                    return (
                                        <button
                                            key={optionLetter}
                                            className={getAnswerClass(q.questionNumber.slice(-2), optionLetter)}
                                            onClick={() => handleSelectAnswer(q.questionNumber.slice(-2), optionLetter)}
                                        >
                                            {optionLetter}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
                <button className='check-btn' onClick={() => setShowResults(true)}>查看答案和解析</button>
                <Explanation questions={data} show={showResults} originalText={fullText} questionType={data[0].questionType} onUpdateArticle={setArticleHtml} currentHtml={articleHtml} />
            </div>
        </div>
    );
};


// 5.3 排序题
const OrderingQuestionComponent: React.FC<QuestionComponentProps<OrderingQuestionType>> = ({ data }) => {
    const [articleHtml, setArticleHtml] = React.useState<string>('');
    const { userAnswers, showResults, handleSelectAnswer, setShowResults, getAnswerClass, resetState } = useAnswerChecking(data);
    const options = useMemo(() => parseCandidateAnswers(data[0]?.candidateAnswers), [data]);

    React.useEffect(() => {
        resetState();
    }, [data]);
    
    const articleContent = useMemo(() => {
        // 直接使用第一个问题的 fullText
        return data[0]?.fullText || '';
    }, [data]);

    const fullText = articleContent;
    const questionTemplate = useMemo(() => {
        let template = data[0]?.question || '';
        Object.entries(userAnswers).forEach(([qNum, answer]) => {
            template = template.replace(`${qNum}.()`, `${qNum}.(${answer})`);
        });
        return template;
    }, [data, userAnswers]);

    const questionNumbers = data.map(q => q.questionNumber.slice(-2));

    return (
        <div className='question-container'>
            <div className='left-panel'>
                <h3>文章内容</h3>
                <div className='source-info'>{data[0].questionSource}</div>
                <div className='full-text'>
                    {/* 使用 FormattedText 组件来展示文章，并正确处理换行符 */}
                    {articleHtml ? (
                        <div dangerouslySetInnerHTML={{ __html: articleHtml }} className="article-content" />
                    ) : (
                        <FormattedText text={articleContent} />
                    )}
                </div>
            </div>
            <div className='right-panel'>
                <h3>作答部分</h3>
                <div className='candidate-answers'>
                    <p className='question-template'>{questionTemplate}</p>
                </div>
                <div className='user-answers'>
                    {questionNumbers.map(qNum => (
                         <div key={qNum} className='answer-row'>
                            <span className='question-number'>{qNum}</span>
                            <div className='options-group'>
                                {options.map(opt => {
                                    const optionLetter = getOptionLetter(opt);
                                    const isUsed = Object.values(userAnswers).includes(optionLetter);
                                    const isUsedByCurrent = userAnswers[qNum] === optionLetter;
                                    
                                    return (
                                        <button
                                            key={optionLetter}
                                            className={getAnswerClass(qNum, optionLetter)}
                                            onClick={() => handleSelectAnswer(qNum, optionLetter)}
                                            disabled={showResults || (isUsed && !isUsedByCurrent)}
                                        >
                                            {optionLetter}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
                <button className='check-btn' onClick={() => setShowResults(true)}>查看答案和解析</button>
                <Explanation questions={data} show={showResults} originalText={fullText} questionType={data[0].questionType} onUpdateArticle={setArticleHtml} currentHtml={articleHtml} />
            </div>
        </div>
    );
};

// =================================================================
// 主分发组件
// =================================================================

interface QuestionDisplayProps {
  questions: QuestionData[] | null;
}

const QuestionDisplay: React.FC<QuestionDisplayProps> = ({ questions }) => {
  if (!questions || questions.length === 0) {
    return <div>请先按顺序选择“考试类型”和“年份”以筛选题目。</div>;
  }

  // 预处理 "同上" 的情况
  const processedQuestions = useMemo(() => {
    if (!questions) return [];
    const firstFullText = questions[0].fullText;
    
    // 检查第一题的文章是否已经包含了所有内容
    const isConsolidated = questions.slice(1).every(q => firstFullText.includes(`(${q.questionNumber.slice(-2)})`));

    return questions.map(originalQ => {
        let displayType = originalQ.questionType;
        // 针对英语（二）指定年份的小标题题，在界面层按“七选五”归类，但保持内部逻辑不变
        const examTypeMatch = originalQ.questionSource.match(/英语（二）/);
        const yearMatch = originalQ.questionSource.match(/(\d{4})/);
        const overrideYears = ['2011','2012','2014','2017','2019','2023','2024'];
        if (examTypeMatch && yearMatch && overrideYears.includes(yearMatch[1]) && originalQ.questionType === '小标题题') {
            displayType = '七选五';
        }
        // 保留原始 questionType，同时附加 displayType
        let q: any = { ...originalQ, displayType };
        // 抽取人名并精简 question 文本
        const { personName, trimmed } = extractPersonName(q.question);
        if (personName) {
            q.personName = personName;
        }
        // 如果第一题包含了所有内容，或者当前题目的内容是"同上"，则使用第一题的全文
        if (isConsolidated || q.fullText === '同上' || (typeof q.fullText === 'string' && q.fullText.includes('同上'))) {
            q.fullText = firstFullText;
        }
        return q;
    });
  }, [questions]);

  const displayType = (processedQuestions[0] as any).displayType || processedQuestions[0].questionType;

  switch (displayType) {
    case '七选五':
      return <SevenFiveQuestionComponent data={processedQuestions as SevenFiveQuestionType[]} />;
    case '小标题题':
      return <SmallHeadingQuestionComponent data={processedQuestions as SmallHeadingQuestionType[]} />;
    case '排序题':
      return <OrderingQuestionComponent data={processedQuestions as OrderingQuestionType[]} />;
    default:
      return <div>未知题型</div>;
  }
};

export default QuestionDisplay;
