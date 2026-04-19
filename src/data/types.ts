/**
 * 七选五题型接口
 */
export interface SevenFiveQuestion {
  questionNumber: string;
  questionSource: string;
  fullText: string;
  question: string;
  candidateAnswers: string;
  answer: string;
  questionType: '七选五';
  explanation?: string;
}

/**
 * 小标题题型接口
 */
export interface SmallHeadingQuestion {
  questionNumber: string;
  questionSource: string;
  fullText: string;
  question: string;
  candidateAnswers: string;
  answer: string;
  questionType: '小标题题';
  explanation?: string;
}

/**
 * 排序题题型接口
 */
export interface OrderingQuestion {
  questionNumber: string;
  questionSource: string;
  fullText: string;
  question: string;
  candidateAnswers: string;
  answer: string;
  questionType: '排序题';
  explanation?: string;
}

/**
 * 所有题型的数据联合类型
 */
export type QuestionData = SevenFiveQuestion | SmallHeadingQuestion | OrderingQuestion;
