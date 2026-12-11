import {
  ExamDefinition,
  ExamQuestion,
  ExamSection,
  SubjectPaper,
} from '../types/exam';

export const DEFAULT_QUESTION_TIME_SECONDS = 60;

export const SAMPLE_CODING_SECTIONS: ExamSection[] = [
  {
    id: 'sec-code-python',
    title: 'Section 1: Python 3 Compiler Tests',
    description: 'Write clean Python 3 code reading from standard input.',
    sectionTimeLimitSeconds: 420,
    defaultQuestionTimeSeconds: 180,
    questionCountLimit: null,
  },
  {
    id: 'sec-code-java',
    title: 'Section 2: Java 21 Compiler Tests',
    description: 'Implement your solution inside public class Main.',
    sectionTimeLimitSeconds: 420,
    defaultQuestionTimeSeconds: 180,
    questionCountLimit: null,
  },
];

export const SAMPLE_CODING_QUESTIONS: ExamQuestion[] = [
  {
    id: 'code-py-1',
    sectionId: 'sec-code-python',
    type: 'coding',
    language: 'both',
    defaultLanguage: 'python',
    category: 'Python / Java Arrays',
    timeLimitSeconds: 180,
    question:
      'Given an integer N on the first line and N space-separated integers on the second line, print the sum of all even numbers in the list.',
    starterCode: `n = int(input().strip())\nnums = list(map(int, input().split()))\n\n# Write your logic below and print the result\n`,
    solutionCode: `n = int(input().strip())\nnums = list(map(int, input().split()))\nprint(sum(x for x in nums if x % 2 == 0))`,
    options: [],
    correctIndex: 0,
    testCases: [
      {
        id: 'tc-py-1',
        input: '5\n1 2 3 4 6',
        expectedOutput: '12',
        isHidden: false,
      },
      {
        id: 'tc-py-2',
        input: '4\n1 3 5 7',
        expectedOutput: '0',
        isHidden: false,
      },
      {
        id: 'tc-py-3',
        input: '6\n10 -4 3 8 1 2',
        expectedOutput: '16',
        isHidden: true,
      },
    ],
  },
  {
    id: 'code-py-2',
    sectionId: 'sec-code-python',
    type: 'coding',
    language: 'both',
    defaultLanguage: 'python',
    category: 'Python / Java Strings',
    timeLimitSeconds: 180,
    question:
      'Read a single line string S and print the total number of vowels (a, e, i, o, u — case-insensitive) present in S.',
    starterCode: `s = input()\n\n# Count vowels and print the integer count\n`,
    solutionCode: `s = input().lower()\nprint(sum(1 for ch in s if ch in "aeiou"))`,
    options: [],
    correctIndex: 0,
    testCases: [
      {
        id: 'tc-py2-1',
        input: 'Teks Academy',
        expectedOutput: '4',
        isHidden: false,
      },
      {
        id: 'tc-py2-2',
        input: 'rhythm',
        expectedOutput: '0',
        isHidden: false,
      },
      {
        id: 'tc-py2-3',
        input: 'AEIOUaeiou',
        expectedOutput: '10',
        isHidden: true,
      },
    ],
  },
  {
    id: 'code-java-1',
    sectionId: 'sec-code-java',
    type: 'coding',
    language: 'both',
    defaultLanguage: 'java',
    category: 'Java / Python Strings',
    timeLimitSeconds: 180,
    question:
      'Read a single word from standard input and print "YES" if it is a palindrome (case-insensitive), otherwise print "NO".',
    starterCode: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (!sc.hasNext()) return;\n        String s = sc.next();\n        // Print YES or NO\n        \n    }\n}\n`,
    solutionCode: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (!sc.hasNext()) return;\n        String s = sc.next().toLowerCase();\n        String rev = new StringBuilder(s).reverse().toString();\n        System.out.println(s.equals(rev) ? "YES" : "NO");\n    }\n}`,
    options: [],
    correctIndex: 0,
    testCases: [
      {
        id: 'tc-java-1',
        input: 'Madam',
        expectedOutput: 'YES',
        isHidden: false,
      },
      {
        id: 'tc-java-2',
        input: 'TeksAcademy',
        expectedOutput: 'NO',
        isHidden: false,
      },
      {
        id: 'tc-java-3',
        input: 'RaceCar',
        expectedOutput: 'YES',
        isHidden: true,
      },
    ],
  },
  {
    id: 'code-java-2',
    sectionId: 'sec-code-java',
    type: 'coding',
    language: 'both',
    defaultLanguage: 'java',
    category: 'Java / Python Arrays',
    timeLimitSeconds: 180,
    question:
      'Given an integer N followed by N integers on standard input, print the maximum integer among them.',
    starterCode: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (!sc.hasNextInt()) return;\n        int n = sc.nextInt();\n        // Read n integers and print the maximum\n        \n    }\n}\n`,
    solutionCode: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (!sc.hasNextInt()) return;\n        int n = sc.nextInt();\n        int maxVal = Integer.MIN_VALUE;\n        for (int i = 0; i < n; i++) {\n            maxVal = Math.max(maxVal, sc.nextInt());\n        }\n        System.out.println(maxVal);\n    }\n}`,
    options: [],
    correctIndex: 0,
    testCases: [
      {
        id: 'tc-java2-1',
        input: '5\n3 9 2 14 7',
        expectedOutput: '14',
        isHidden: false,
      },
      {
        id: 'tc-java2-2',
        input: '3\n-10 -3 -25',
        expectedOutput: '-3',
        isHidden: false,
      },
      {
        id: 'tc-java2-3',
        input: '4\n0 0 0 0',
        expectedOutput: '0',
        isHidden: true,
      },
    ],
  },
];

export function createSampleCodingSubjectPaper(
  examId: string,
  facultyName = 'Prof. Vikram Reddy',
  facultyEmail = 'vikram.coding@institute.demo'
): SubjectPaper {
  return {
    id: `subj-coding-lab-${Date.now().toString(36)}`,
    examId,
    subjectName: 'Java & Python Compiler Test Lab',
    description:
      'Live coding verification paper with 2 Python 3 and 2 Java 21 problems + automated sample & hidden test cases.',
    facultyName,
    facultyEmail: facultyEmail.trim().toLowerCase(),
    defaultQuestionTimeSeconds: 180,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    paperStatus: 'live',
    isActive: true,
    createdAt: Date.now(),
    sections: SAMPLE_CODING_SECTIONS.map((s) => ({ ...s })),
    questions: SAMPLE_CODING_QUESTIONS.map((q) => ({
      ...q,
      testCases: q.testCases?.map((tc) => ({ ...tc })),
    })),
  };
}

export const SAMPLE_EXAMS: ExamDefinition[] = [
  {
    id: 'institute-midterm-2026',
    title: 'Institute Mid-Term Assessment — 2026',
    description:
      'Common institute-wide examination. Select your enrolled subject below to load your faculty question paper.',
    defaultQuestionTimeSeconds: 60,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    startsAt: null,
    endsAt: null,
    isActive: true,
    createdAt: 1735689600000,
    createdByEmail: 'teksacademyd@gmail.com',
  },
];

export const SAMPLE_SUBJECTS: SubjectPaper[] = [
  {
    id: 'subj-aws-cloud',
    examId: 'institute-midterm-2026',
    subjectName: 'AWS Cloud & Solutions Architecture',
    description:
      'Covers IAM security, VPC networking, S3 storage classes, Lambda serverless, RDS Multi-AZ, DynamoDB DAX, and CloudFront.',
    facultyName: 'Prof. Ananya Sharma',
    facultyEmail: 'ananya.aws@institute.demo',
    defaultQuestionTimeSeconds: 60,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    paperStatus: 'live',
    isActive: true,
    createdAt: 1735689600000,
    sections: [
      {
        id: 'sec-core-infra',
        title: 'Section 1: Security & Core Networking',
        description: 'IAM permissions, VPC routing, and Application Load Balancing.',
        sectionTimeLimitSeconds: 180,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
      {
        id: 'sec-storage-compute',
        title: 'Section 2: Storage, Compute & Databases',
        description: 'S3 tiers, AWS Lambda limits, RDS Multi-AZ, and DynamoDB DAX.',
        sectionTimeLimitSeconds: 240,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
      {
        id: 'sec-delivery-audit',
        title: 'Section 3: Content Delivery, Messaging & Auditing',
        description: 'CloudFront OAC, SNS/SQS fan-out architecture, and CloudTrail.',
        sectionTimeLimitSeconds: 180,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
    ],
    questions: [
      {
        id: 'aws-q1',
        sectionId: 'sec-core-infra',
        category: 'IAM & Security',
        timeLimitSeconds: 60,
        question:
          'An application running on an Amazon EC2 instance needs to read objects from a private Amazon S3 bucket. What is the most secure way to grant the instance access?',
        options: [
          'Store an IAM user access key and secret key in environment variables on the EC2 instance',
          'Attach an IAM Role with S3 read permissions directly to the EC2 instance profile',
          'Make the S3 bucket public and restrict access using the instance public IP address',
          'Embed AWS root account credentials inside the application configuration file',
        ],
        correctIndex: 1,
      },
      {
        id: 'aws-q2',
        sectionId: 'sec-core-infra',
        category: 'Networking & VPC',
        timeLimitSeconds: 60,
        question:
          'Instances inside a private subnet in an Amazon VPC need to download OS security patches from the internet without allowing inbound connections from the internet. Which AWS component should you configure?',
        options: [
          'Attach an Internet Gateway directly to the private subnet route table',
          'Place a NAT Gateway in a public subnet and route 0.0.0.0/0 from the private subnet to it',
          'Configure a Network ACL rule allowing all inbound TCP traffic on port 443',
          'Use an AWS Direct Connect virtual interface to bypass the VPC router',
        ],
        correctIndex: 1,
      },
      {
        id: 'aws-q6',
        sectionId: 'sec-core-infra',
        category: 'Load Balancing & Scaling',
        timeLimitSeconds: 60,
        question:
          'Which Elastic Load Balancing type operates at Layer 7 (HTTP/HTTPS) and supports host-based and path-based routing to target groups?',
        options: [
          'Network Load Balancer (NLB)',
          'Gateway Load Balancer (GWLB)',
          'Application Load Balancer (ALB)',
          'Classic Load Balancer without listeners',
        ],
        correctIndex: 2,
      },
      {
        id: 'aws-q3',
        sectionId: 'sec-storage-compute',
        category: 'Storage (S3)',
        timeLimitSeconds: 60,
        question:
          'Which Amazon S3 storage class is specifically designed for data with unknown or changing access patterns that automatically moves objects between access tiers without retrieval fees?',
        options: [
          'S3 Standard-Infrequent Access (S3 Standard-IA)',
          'S3 Glacier Deep Archive',
          'S3 Intelligent-Tiering',
          'S3 One Zone-IA',
        ],
        correctIndex: 2,
      },
      {
        id: 'aws-q4',
        sectionId: 'sec-storage-compute',
        category: 'Compute & Serverless',
        timeLimitSeconds: 60,
        question:
          'What is the maximum execution timeout duration for a single invocation of an AWS Lambda function?',
        options: ['5 minutes', '15 minutes', '60 minutes', '24 hours'],
        correctIndex: 1,
      },
      {
        id: 'aws-q5',
        sectionId: 'sec-storage-compute',
        category: 'Databases',
        timeLimitSeconds: 60,
        question:
          'A team runs a PostgreSQL workload on Amazon RDS and requires automated failover across Availability Zones for high availability without changing the application connection string. Which feature should they enable?',
        options: [
          'RDS Read Replicas in the same Availability Zone',
          'RDS Multi-AZ deployment',
          'Amazon ElastiCache for Redis cluster mode',
          'Manual RDS snapshots scheduled every 5 minutes',
        ],
        correctIndex: 1,
      },
      {
        id: 'aws-q7',
        sectionId: 'sec-storage-compute',
        category: 'NoSQL & DynamoDB',
        timeLimitSeconds: 60,
        question:
          'Which Amazon DynamoDB capability provides an in-memory cache that delivers microsecond read latency for read-heavy workloads without modifying application logic significantly?',
        options: [
          'DynamoDB Streams',
          'DynamoDB Accelerator (DAX)',
          'DynamoDB Global Tables',
          'DynamoDB Time to Live (TTL)',
        ],
        correctIndex: 1,
      },
      {
        id: 'aws-q8',
        sectionId: 'sec-delivery-audit',
        category: 'Content Delivery & DNS',
        timeLimitSeconds: 60,
        question:
          'How can you restrict access to static assets in an Amazon S3 bucket so that users can only retrieve files through Amazon CloudFront and never directly via the S3 bucket URL?',
        options: [
          'Enable S3 Transfer Acceleration on the bucket',
          'Configure CloudFront Origin Access Control (OAC) and update the S3 bucket policy to allow only CloudFront',
          'Set the S3 ACL to public-read and attach a WAF to the bucket',
          'Use Amazon Route 53 failover routing directly to the S3 endpoint',
        ],
        correctIndex: 1,
      },
      {
        id: 'aws-q9',
        sectionId: 'sec-delivery-audit',
        category: 'Messaging & Decoupling',
        timeLimitSeconds: 60,
        question:
          'An e-commerce order service must publish a single event that simultaneously triggers an inventory microservice, an email notification microservice, and an analytics pipeline. Which AWS pattern fits best?',
        options: [
          'Publish to an Amazon SNS topic subscribed to multiple Amazon SQS queues (fan-out)',
          'Poll a single Amazon SQS Standard queue from all three services competing for messages',
          'Write order records to Amazon Glacier and trigger S3 Batch Operations',
          'Use an Amazon EC2 Auto Scaling lifecycle hook to invoke each service synchronously',
        ],
        correctIndex: 0,
      },
      {
        id: 'aws-q10',
        sectionId: 'sec-delivery-audit',
        category: 'Security & Monitoring',
        timeLimitSeconds: 60,
        question:
          'Which AWS service records all API calls made in your AWS account—including calls from the Console, SDKs, and CLI—for security auditing and compliance?',
        options: [
          'Amazon CloudWatch Logs',
          'AWS CloudTrail',
          'Amazon Inspector',
          'AWS Trusted Advisor',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 'subj-python-dsa',
    examId: 'institute-midterm-2026',
    subjectName: 'Python & Data Structures',
    description:
      'Assesses core Python semantics, time complexity, hash maps, trees, and algorithmic problem solving.',
    facultyName: 'Prof. Karthik Rao',
    facultyEmail: 'karthik.python@institute.demo',
    defaultQuestionTimeSeconds: 60,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    paperStatus: 'live',
    isActive: true,
    createdAt: 1735689600100,
    sections: [
      {
        id: 'sec-py-core',
        title: 'Section 1: Python Fundamentals',
        description: 'Data types, mutability, and comprehension behavior.',
        sectionTimeLimitSeconds: 180,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
      {
        id: 'sec-py-dsa',
        title: 'Section 2: Algorithms & Complexity',
        description: 'Big-O analysis, sorting, and data structure trade-offs.',
        sectionTimeLimitSeconds: 180,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
    ],
    questions: [
      {
        id: 'py-q1',
        sectionId: 'sec-py-core',
        category: 'Python Types',
        timeLimitSeconds: 60,
        question: 'Which built-in Python data type is immutable?',
        options: ['list', 'dict', 'tuple', 'set'],
        correctIndex: 2,
      },
      {
        id: 'py-q2',
        sectionId: 'sec-py-core',
        category: 'Functions',
        timeLimitSeconds: 60,
        question: 'What does a Python function return if it finishes without executing a return statement?',
        options: ['0', 'False', 'None', 'Raises ValueError'],
        correctIndex: 2,
      },
      {
        id: 'py-q3',
        sectionId: 'sec-py-dsa',
        category: 'Hash Tables',
        timeLimitSeconds: 60,
        question: 'What is the average-case time complexity of looking up a key in a Python dict?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        correctIndex: 0,
      },
      {
        id: 'py-q4',
        sectionId: 'sec-py-dsa',
        category: 'Searching',
        timeLimitSeconds: 60,
        question: 'Binary search requires the input array to satisfy which condition?',
        options: [
          'Must contain only positive integers',
          'Must be sorted in monotonic order',
          'Must have length as a power of 2',
          'Must have zero duplicate values',
        ],
        correctIndex: 1,
      },
      {
        id: 'py-q5',
        sectionId: 'sec-py-dsa',
        category: 'Stacks & Queues',
        timeLimitSeconds: 60,
        question: 'Which traversal of a binary tree uses a FIFO queue instead of recursion/stack?',
        options: [
          'Pre-order traversal',
          'In-order traversal',
          'Breadth-first (Level-order) traversal',
          'Post-order traversal',
        ],
        correctIndex: 2,
      },
    ],
  },
  {
    id: 'subj-coding-lab',
    examId: 'institute-midterm-2026',
    subjectName: 'Java & Python Coding Lab',
    description:
      'Hands-on live coding assessment featuring real-time Python 3 (in-browser) and Java execution with automated test cases.',
    facultyName: 'Prof. Vikram Reddy',
    facultyEmail: 'vikram.coding@institute.demo',
    defaultQuestionTimeSeconds: 180,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    paperStatus: 'live',
    isActive: true,
    createdAt: 1735689600200,
    sections: SAMPLE_CODING_SECTIONS,
    questions: SAMPLE_CODING_QUESTIONS,
  },
];
