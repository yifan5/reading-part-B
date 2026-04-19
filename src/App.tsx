import React, { useState, useEffect, useMemo } from 'react';
import { QuestionData } from './data/types';
import QuestionDisplay from './components/QuestionDisplay';

// 辅助函数：从 questionSource 提取年份
const getYearFromSource = (source: string): string | null => {
    const match = source.match(/\d{4}/);
    return match ? match[0] : null;
};

// 辅助函数：从 questionSource 提取考试种类
const getExamTypeFromSource = (source: string): string => {
    if (source.includes('英语（一）')) return '英语（一）';
    if (source.includes('英语（二）')) return '英语（二）';
    if (source.includes('英语')) return '英语';
    return '其他';
};

/**
 * 供“筛选/归类”使用的显示题型。
 * 目前需求：英语（二）且年份为 2011、2012、2014、2017、2019、2023、2024 的“小标题题”一律归为“七选五”。
 * 其它情况保持原来的 questionType。
 */
const getDisplayQuestionType = (q: QuestionData): string => {
    const examType = getExamTypeFromSource(q.questionSource);
    const year = getYearFromSource(q.questionSource);
    const overrideYears = ['2011', '2012', '2014', '2017', '2019', '2023', '2024'];
    if (examType === '英语（二）' && overrideYears.includes(year || '') && q.questionType === '小标题题') {
        return '七选五';
    }
    return q.questionType;
};

// 辅助函数：将题目分组
const groupQuestions = (questions: QuestionData[]): QuestionData[][] => {
    const groups: { [key: string]: QuestionData[] } = {};
    questions.forEach(q => {
        const year = getYearFromSource(q.questionSource);
        const examType = getExamTypeFromSource(q.questionSource);
        const displayType = getDisplayQuestionType(q);
        const key = `${year}-${examType}-${displayType}`;
        if (!groups[key]) {
            groups[key] = [];
        }
        groups[key].push(q);
    });
    return Object.values(groups);
};

function App() {
    const [allQuestions, setAllQuestions] = useState<QuestionData[]>([]);
    const [allCombinations, setAllCombinations] = useState<{ examType: string; year: string | null; questionType: string }[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const [selectedExam, setSelectedExam] = useState<string>('全部');
    const [selectedYear, setSelectedYear] = useState<string>('全部');
    const [selectedType, setSelectedType] = useState<string>('全部');

    useEffect(() => {
        const fetchQuestions = async () => {
            try {
                const questionFileNames = ['七选五.json', '小标题.json', '排序题.json'];
                const fetchPromises = questionFileNames.map(fileName =>
                    fetch(`/题目data/${fileName}`).then(res => {
                        if (!res.ok) throw new Error(`加载文件失败: ${fileName}`);
                        return res.json();
                    })
                );

                const results = await Promise.all(fetchPromises);
                const combinedQuestions: QuestionData[] = results.flat();
                
                const questionsWithDefaults = combinedQuestions.map(q => ({
                    ...q,
                    explanation: q.explanation || '暂无解析'
                }));

                const combinations = combinedQuestions.map(q => ({
                    examType: getExamTypeFromSource(q.questionSource),
                    year: getYearFromSource(q.questionSource),
                    questionType: getDisplayQuestionType(q)
                }));
                
                // 去重
                const uniqueCombinations = Array.from(new Set(combinations.map(c => JSON.stringify(c)))).map(s => JSON.parse(s));

                setAllQuestions(questionsWithDefaults);
                setAllCombinations(uniqueCombinations);
            } catch (err) {
                setError(err instanceof Error ? err.message : '发生未知错误');
            } finally {
                setIsLoading(false);
            }
        };

        fetchQuestions();
    }, []);

    const { examTypes, years, questionTypes } = useMemo(() => {
        let filteredForExam = allCombinations;
        let filteredForYear = allCombinations;
        let filteredForType = allCombinations;

        // Filter for available Exam Types
        if (selectedYear !== '全部') {
            filteredForExam = filteredForExam.filter(c => c.year === selectedYear);
        }
        if (selectedType !== '全部') {
            filteredForExam = filteredForExam.filter(c => c.questionType === selectedType);
        }
        const examTypes = ['全部', ...Array.from(new Set(filteredForExam.map(c => c.examType)))];

        // Filter for available Years
        if (selectedExam !== '全部') {
            filteredForYear = filteredForYear.filter(c => c.examType === selectedExam);
        }
        if (selectedType !== '全部') {
            filteredForYear = filteredForYear.filter(c => c.questionType === selectedType);
        }
        const years = ['全部', ...Array.from(new Set(filteredForYear.map(c => c.year).filter(Boolean) as string[])).sort((a, b) => parseInt(b) - parseInt(a))];

        // Filter for available Question Types
        if (selectedExam !== '全部') {
            filteredForType = filteredForType.filter(c => c.examType === selectedExam);
        }
        if (selectedYear !== '全部') {
            filteredForType = filteredForType.filter(c => c.year === selectedYear);
        }
        const questionTypes = ['全部', ...Array.from(new Set(filteredForType.map(c => c.questionType)))];
        
        return { examTypes, years, questionTypes };
    }, [allCombinations, selectedExam, selectedYear, selectedType]);

    const filteredQuestionGroups = useMemo(() => {
        if (selectedExam === '全部' || selectedYear === '全部' || selectedType === '全部') {
            return [];
        }
        const groups = groupQuestions(allQuestions);
        return groups.filter(group => {
            if (group.length === 0) return false;
            const firstQuestion = group[0];
            const examMatch = getExamTypeFromSource(firstQuestion.questionSource) === selectedExam;
            const yearMatch = getYearFromSource(firstQuestion.questionSource) === selectedYear;
            const typeMatch = getDisplayQuestionType(firstQuestion) === selectedType;
            return examMatch && yearMatch && typeMatch;
        });
    }, [allQuestions, selectedExam, selectedYear, selectedType]);
    
    const handleExamChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedExam(e.target.value);
    };

    const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedYear(e.target.value);
    };
    
    const handleTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedType(e.target.value);
    };


    if (isLoading) return <div>数据加载中...</div>;
    if (error) return <div>加载错误: {error}</div>;

    return (
        <div className="App">
            <header className="app-header">
                <h1>考研英语新题型练习</h1>
                <div className="filters">
                    <select value={selectedExam} onChange={handleExamChange}>
                        {examTypes.map(e => <option key={e} value={e}>{e === '全部' ? '选择考试类型' : e}</option>)}
                    </select>

                    <select value={selectedYear} onChange={handleYearChange}>
                        {years.map(y => <option key={y} value={y}>{y === '全部' ? '选择年份' : y}</option>)}
                    </select>

                    <select value={selectedType} onChange={handleTypeChange}>
                        {questionTypes.map(t => <option key={t} value={t}>{t === '全部' ? '选择题型' : t}</option>)}
                    </select>
                </div>
            </header>

            <main>
                <div className='selection-info'>
                     <p>
                        {selectedExam !== '全部' && <span>{selectedExam}</span>}
                        {selectedYear !== '全部' && <span> - {selectedYear}</span>}
                        {selectedType !== '全部' && <span> - {selectedType}</span>}
                    </p>
                </div>
                <QuestionDisplay questions={filteredQuestionGroups.length > 0 ? filteredQuestionGroups[0] : null} />
            </main>
        </div>
    );
}

export default App;
