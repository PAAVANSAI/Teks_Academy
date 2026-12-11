import {
  ExamDefinition,
  ExamQuestion,
  ExamSection,
  FacultyAccount,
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
    title: 'Section 2: Java Compiler Tests',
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
    category: 'Python If-Else',
    timeLimitSeconds: 180,
    question:
      'Read an integer score (0 to 100) from input. Print "DISTINCTION" if score >= 75, "PASS" if score >= 40, otherwise print "FAIL".',
    starterCode: `score = int(input().strip())\n\n# Write your if-elif-else logic and print DISTINCTION, PASS, or FAIL\n`,
    solutionCode: `score = int(input().strip())\nif score >= 75:\n    print("DISTINCTION")\nelif score >= 40:\n    print("PASS")\nelse:\n    print("FAIL")`,
    options: [],
    correctIndex: 0,
    testCases: [
      { id: 'tc-py1-1', input: '82', expectedOutput: 'DISTINCTION', isHidden: false },
      { id: 'tc-py1-2', input: '40', expectedOutput: 'PASS', isHidden: false },
      { id: 'tc-py1-3', input: '28', expectedOutput: 'FAIL', isHidden: true },
    ],
  },
  {
    id: 'code-py-2',
    sectionId: 'sec-code-python',
    type: 'coding',
    language: 'both',
    defaultLanguage: 'python',
    category: 'Python Loops',
    timeLimitSeconds: 180,
    question:
      'Given an integer N on the first line and N space-separated integers on the second line, use a loop to calculate and print the sum of all even numbers.',
    starterCode: `n = int(input().strip())\nnums = list(map(int, input().split()))\n\n# Loop through nums and print the sum of even numbers\n`,
    solutionCode: `n = int(input().strip())\nnums = list(map(int, input().split()))\ntotal = 0\nfor x in nums:\n    if x % 2 == 0:\n        total += x\nprint(total)`,
    options: [],
    correctIndex: 0,
    testCases: [
      { id: 'tc-py2-1', input: '5\n1 2 3 4 6', expectedOutput: '12', isHidden: false },
      { id: 'tc-py2-2', input: '4\n1 3 5 7', expectedOutput: '0', isHidden: false },
      { id: 'tc-py2-3', input: '6\n10 -4 3 8 1 2', expectedOutput: '16', isHidden: true },
    ],
  },
  {
    id: 'code-java-1',
    sectionId: 'sec-code-java',
    type: 'coding',
    language: 'both',
    defaultLanguage: 'java',
    category: 'Java If-Else',
    timeLimitSeconds: 180,
    question:
      'Read three space-separated integers A, B, and C from standard input and print the largest integer using if-else conditions.',
    starterCode: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int a = sc.nextInt();\n        int b = sc.nextInt();\n        int c = sc.nextInt();\n        // Find and print the largest using if-else\n        \n    }\n}\n`,
    solutionCode: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int a = sc.nextInt();\n        int b = sc.nextInt();\n        int c = sc.nextInt();\n        int max = a;\n        if (b >= a && b >= c) {\n            max = b;\n        } else if (c >= a && c >= b) {\n            max = c;\n        }\n        System.out.println(max);\n    }\n}`,
    options: [],
    correctIndex: 0,
    testCases: [
      { id: 'tc-java1-1', input: '10 25 15', expectedOutput: '25', isHidden: false },
      { id: 'tc-java1-2', input: '-5 -2 -9', expectedOutput: '-2', isHidden: false },
      { id: 'tc-java1-3', input: '7 7 3', expectedOutput: '7', isHidden: true },
    ],
  },
  {
    id: 'code-java-2',
    sectionId: 'sec-code-java',
    type: 'coding',
    language: 'both',
    defaultLanguage: 'java',
    category: 'Java Loops',
    timeLimitSeconds: 180,
    question:
      'Given a positive integer N from standard input, use a loop to calculate and print the sum of all integers from 1 to N (inclusive) that are divisible by 3.',
    starterCode: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        // Use a loop to sum multiples of 3 from 1 to n\n        \n    }\n}\n`,
    solutionCode: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        int sum = 0;\n        for (int i = 1; i <= n; i++) {\n            if (i % 3 == 0) {\n                sum += i;\n            }\n        }\n        System.out.println(sum);\n    }\n}`,
    options: [],
    correctIndex: 0,
    testCases: [
      { id: 'tc-java2-1', input: '10', expectedOutput: '18', isHidden: false },
      { id: 'tc-java2-2', input: '5', expectedOutput: '3', isHidden: false },
      { id: 'tc-java2-3', input: '15', expectedOutput: '45', isHidden: true },
    ],
  },
];

export const SAMPLE_EXAMS: ExamDefinition[] = [
  {
    id: 'tcra-assessment',
    title: 'TCRA (Teks Career Readiness Assessment)',
    description:
      'Real-time Career Readiness Assessment across Python, Java, and AWS. Select your enrolled subject below to begin.',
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
  {
    id: 'ds-practical-assessment',
    title: 'Data Science Practical Assessment (Colab)',
    description:
      'Easy-to-medium Data Science exam with live datasets for pandas, numpy, matplotlib, and seaborn. Trainer: Akshith Kumar.',
    defaultQuestionTimeSeconds: 60,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    startsAt: null,
    endsAt: null,
    isActive: true,
    createdAt: 1735689500000,
    createdByEmail: 'teksacademyd@gmail.com',
  },
];

export const SAMPLE_STUDENT_SCORES_CSV = `StudentID,Name,City,Score,AttendancePct
101,Aarav,hyderabad,85,92
102,Bhavya,  BENGALURU ,78,88
103,Charan,chennai,,95
104,Diya,Hyderabad,90,96
104,Diya,Hyderabad,90,96
105,Eshan,bengaluru,68,
106,Farah,  Chennai ,82,84
107,Gaurav,HYDERABAD,,79
108,Harini,Bengaluru,74,90
109,Ishaan,Chennai,88,94
109,Ishaan,Chennai,88,94
110,Jiya,hyderabad,75,86`;

export const SAMPLE_DIRTY_DATASET_CSV = `OrderID,CustomerName,Region,Category,Units,UnitPrice,DiscountPct
1001,Ananya Sharma,south,Electronics,2,15000,10
1002,Rahul Verma,North,Furniture,1,12000,5
1003,Priya Nair,  SOUTH ,Electronics,3,15000,
1004,Karthik Rao,West,Office Supplies,5,800,0
1004,Karthik Rao,West,Office Supplies,5,800,0
1005,Sneha Reddy,east,Furniture,,12000,15
1006,Vikram Joshi,North,Electronics,1,,5
1007,Meera Iyer,South,Office Supplies,10,800,10
1008,Arjun Patel,WEST,Furniture,2,12000,
1009,Divya Menon,East,Electronics,2,15000,10
1009,Divya Menon,East,Electronics,2,15000,10
1010,Rohan Das,north,Office Supplies,4,800,5`;

export const SAMPLE_FACULTY_ACCOUNTS: FacultyAccount[] = [
  {
    id: 'sindhu_ramya_teksacademy_com',
    name: 'Sindhu, Ramya',
    email: 'sindhu.ramya@teksacademy.com',
    subjectHint: 'Python',
    createdAt: 1735689600000,
    createdBy: 'teksacademyd@gmail.com',
  },
  {
    id: 'saketh_teksacademy_com',
    name: 'Saketh Sir',
    email: 'saketh@teksacademy.com',
    subjectHint: 'Java',
    createdAt: 1735689600100,
    createdBy: 'teksacademyd@gmail.com',
  },
  {
    id: 'paavansai_teksacademy_com',
    name: 'Paavan Sai Sir',
    email: 'paavansai@teksacademy.com',
    subjectHint: 'AWS',
    createdAt: 1735689600200,
    createdBy: 'teksacademyd@gmail.com',
  },
  {
    id: 'akshithkumar_teksacademy_com',
    name: 'Akshith Kumar',
    email: 'akshithkumar@teksacademy.com',
    subjectHint: 'Data Science',
    createdAt: 1735689600300,
    createdBy: 'teksacademyd@gmail.com',
  },
];

export const SAMPLE_SUBJECTS: SubjectPaper[] = [
  {
    id: 'subj-tcra-python',
    examId: 'tcra-assessment',
    subjectName: 'Python',
    description:
      'Covers Python fundamentals (MCQs) plus hands-on compiler coding problems on if-else conditions and loops.',
    facultyName: 'Sindhu, Ramya',
    facultyEmail: 'sindhu.ramya@teksacademy.com',
    defaultQuestionTimeSeconds: 60,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    paperStatus: 'live',
    isActive: true,
    createdAt: 1735689600000,
    sections: [
      {
        id: 'sec-py-mcqs',
        title: 'Section 1: Python Fundamentals (MCQs)',
        description: 'Core data types, if-elif-else, loops, and functions.',
        sectionTimeLimitSeconds: 300,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
      {
        id: 'sec-py-coding',
        title: 'Section 2: Python Hands-On Coding (If-Else & Loops)',
        description: 'Write and test Python code with sample & hidden test cases.',
        sectionTimeLimitSeconds: 420,
        defaultQuestionTimeSeconds: 180,
        questionCountLimit: null,
      },
    ],
    questions: [
      {
        id: 'tcra-py-mcq1',
        sectionId: 'sec-py-mcqs',
        type: 'mcq',
        category: 'Data Types',
        timeLimitSeconds: 60,
        question: 'Which built-in Python data type is immutable?',
        options: ['list', 'dict', 'tuple', 'set'],
        correctIndex: 2,
      },
      {
        id: 'tcra-py-mcq2',
        sectionId: 'sec-py-mcqs',
        type: 'mcq',
        category: 'If-Else Control Flow',
        timeLimitSeconds: 60,
        question:
          'What will be printed by: x = 15; print("A" if x > 20 else "B" if x > 10 else "C")?',
        options: ['A', 'B', 'C', 'SyntaxError'],
        correctIndex: 1,
      },
      {
        id: 'tcra-py-mcq3',
        sectionId: 'sec-py-mcqs',
        type: 'mcq',
        category: 'Loops',
        timeLimitSeconds: 60,
        question: 'How many times will the loop `for i in range(2, 10, 2):` execute?',
        options: ['3 times', '4 times', '5 times', '8 times'],
        correctIndex: 1,
      },
      {
        id: 'tcra-py-mcq4',
        sectionId: 'sec-py-mcqs',
        type: 'mcq',
        category: 'Loops',
        timeLimitSeconds: 60,
        question: 'Which statement skips the rest of the current loop iteration and jumps to the next iteration?',
        options: ['break', 'pass', 'continue', 'return'],
        correctIndex: 2,
      },
      {
        id: 'tcra-py-mcq5',
        sectionId: 'sec-py-mcqs',
        type: 'mcq',
        category: 'Functions',
        timeLimitSeconds: 60,
        question:
          'What does a Python function return if it completes without executing a return statement?',
        options: ['0', 'False', 'None', 'Empty string ""'],
        correctIndex: 2,
      },
      {
        ...SAMPLE_CODING_QUESTIONS[0],
        id: 'tcra-py-code1',
        sectionId: 'sec-py-coding',
      },
      {
        ...SAMPLE_CODING_QUESTIONS[1],
        id: 'tcra-py-code2',
        sectionId: 'sec-py-coding',
      },
    ],
  },
  {
    id: 'subj-tcra-java',
    examId: 'tcra-assessment',
    subjectName: 'Java',
    description:
      'Covers Java core concepts (MCQs) plus hands-on compiler coding problems on if-else conditions and loops.',
    facultyName: 'Saketh Sir',
    facultyEmail: 'saketh@teksacademy.com',
    defaultQuestionTimeSeconds: 60,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    paperStatus: 'live',
    isActive: true,
    createdAt: 1735689600100,
    sections: [
      {
        id: 'sec-java-mcqs',
        title: 'Section 1: Java Core Basics (MCQs)',
        description: 'Syntax, primitive types, if-else, loops, and Strings.',
        sectionTimeLimitSeconds: 300,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
      {
        id: 'sec-java-coding',
        title: 'Section 2: Java Hands-On Coding (If-Else & Loops)',
        description: 'Implement solutions inside public class Main.',
        sectionTimeLimitSeconds: 420,
        defaultQuestionTimeSeconds: 180,
        questionCountLimit: null,
      },
    ],
    questions: [
      {
        id: 'tcra-java-mcq1',
        sectionId: 'sec-java-mcqs',
        type: 'mcq',
        category: 'Java Basics',
        timeLimitSeconds: 60,
        question: 'Which method signature is the valid entry point for a standalone Java program?',
        options: [
          'public void main(String args)',
          'public static void main(String[] args)',
          'static int main(String[] args)',
          'private static void start(String[] args)',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-java-mcq2',
        sectionId: 'sec-java-mcqs',
        type: 'mcq',
        category: 'Data Types',
        timeLimitSeconds: 60,
        question: 'Which of the following is NOT a primitive data type in Java?',
        options: ['int', 'boolean', 'String', 'double'],
        correctIndex: 2,
      },
      {
        id: 'tcra-java-mcq3',
        sectionId: 'sec-java-mcqs',
        type: 'mcq',
        category: 'If-Else & Switch',
        timeLimitSeconds: 60,
        question:
          'What is printed by: int x = 7; if (x % 2 == 0) System.out.print("Even"); else System.out.print("Odd");?',
        options: ['Even', 'Odd', '7', 'Compilation error'],
        correctIndex: 1,
      },
      {
        id: 'tcra-java-mcq4',
        sectionId: 'sec-java-mcqs',
        type: 'mcq',
        category: 'Loops',
        timeLimitSeconds: 60,
        question: 'Which Java loop is guaranteed to execute its body at least once even if the condition is false?',
        options: ['for loop', 'while loop', 'do-while loop', 'enhanced for-each loop'],
        correctIndex: 2,
      },
      {
        id: 'tcra-java-mcq5',
        sectionId: 'sec-java-mcqs',
        type: 'mcq',
        category: 'Strings',
        timeLimitSeconds: 60,
        question: 'Which method correctly compares the text content of two Java String objects?',
        options: ['str1 == str2', 'str1.equals(str2)', 'str1.copy(str2)', 'str1.same(str2)'],
        correctIndex: 1,
      },
      {
        ...SAMPLE_CODING_QUESTIONS[2],
        id: 'tcra-java-code1',
        sectionId: 'sec-java-coding',
      },
      {
        ...SAMPLE_CODING_QUESTIONS[3],
        id: 'tcra-java-code2',
        sectionId: 'sec-java-coding',
      },
    ],
  },
  {
    id: 'subj-tcra-aws',
    examId: 'tcra-assessment',
    subjectName: 'AWS',
    description:
      'Covers core AWS services including IAM, VPC, EC2, S3, Lambda, RDS Multi-AZ, DynamoDB DAX, CloudFront, SNS/SQS, and CloudTrail.',
    facultyName: 'Paavan Sai Sir',
    facultyEmail: 'paavansai@teksacademy.com',
    defaultQuestionTimeSeconds: 60,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    paperStatus: 'live',
    isActive: true,
    createdAt: 1735689600200,
    sections: [
      {
        id: 'sec-aws-core',
        title: 'Section 1: Security & Core Networking',
        description: 'IAM permissions, VPC routing, and Application Load Balancing.',
        sectionTimeLimitSeconds: 180,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
      {
        id: 'sec-aws-storage',
        title: 'Section 2: Storage, Compute & Databases',
        description: 'S3 tiers, AWS Lambda limits, RDS Multi-AZ, and DynamoDB DAX.',
        sectionTimeLimitSeconds: 240,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
      {
        id: 'sec-aws-delivery',
        title: 'Section 3: Delivery, Messaging & Auditing',
        description: 'CloudFront OAC, SNS/SQS fan-out architecture, and CloudTrail.',
        sectionTimeLimitSeconds: 180,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
    ],
    questions: [
      {
        id: 'tcra-aws-q1',
        sectionId: 'sec-aws-core',
        type: 'mcq',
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
        id: 'tcra-aws-q2',
        sectionId: 'sec-aws-core',
        type: 'mcq',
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
        id: 'tcra-aws-q3',
        sectionId: 'sec-aws-core',
        type: 'mcq',
        category: 'Load Balancing',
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
        id: 'tcra-aws-q4',
        sectionId: 'sec-aws-storage',
        type: 'mcq',
        category: 'Amazon S3',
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
        id: 'tcra-aws-q5',
        sectionId: 'sec-aws-storage',
        type: 'mcq',
        category: 'AWS Lambda',
        timeLimitSeconds: 60,
        question:
          'What is the maximum execution timeout duration for a single invocation of an AWS Lambda function?',
        options: ['5 minutes', '15 minutes', '60 minutes', '24 hours'],
        correctIndex: 1,
      },
      {
        id: 'tcra-aws-q6',
        sectionId: 'sec-aws-storage',
        type: 'mcq',
        category: 'Amazon RDS',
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
        id: 'tcra-aws-q7',
        sectionId: 'sec-aws-storage',
        type: 'mcq',
        category: 'DynamoDB',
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
        id: 'tcra-aws-q8',
        sectionId: 'sec-aws-delivery',
        type: 'mcq',
        category: 'CloudFront',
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
        id: 'tcra-aws-q9',
        sectionId: 'sec-aws-delivery',
        type: 'mcq',
        category: 'SNS & SQS',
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
        id: 'tcra-aws-q10',
        sectionId: 'sec-aws-delivery',
        type: 'mcq',
        category: 'CloudTrail',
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
    id: 'subj-ds-akshith',
    examId: 'ds-practical-assessment',
    subjectName: 'Data Science',
    description:
      'Easy-to-medium Data Cleaning, Exploratory Analysis, and Visualization exam powered by pandas, numpy, matplotlib, and seaborn.',
    facultyName: 'Akshith Kumar',
    facultyEmail: 'akshithkumar@teksacademy.com',
    defaultQuestionTimeSeconds: 60,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    paperStatus: 'live',
    isActive: true,
    createdAt: 1735689600300,
    sections: [
      {
        id: 'sec-ds-mcq',
        title: 'Section 1: Data Science Fundamentals (Easy MCQs)',
        description: '4 foundational questions on pandas, numpy, matplotlib, and seaborn.',
        sectionTimeLimitSeconds: null,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
      {
        id: 'sec-ds-easy-clean',
        title: 'Section 2: Easy — Data Cleaning Lab (Colab)',
        description: 'Clean duplicate records, text casing, and missing values in student_scores_dirty.csv.',
        sectionTimeLimitSeconds: null,
        defaultQuestionTimeSeconds: 420,
        questionCountLimit: null,
      },
      {
        id: 'sec-ds-medium-eda',
        title: 'Section 3: Medium — Analysis & Visualization Lab (Colab)',
        description: 'Aggregate sales_dirty.csv and generate a Seaborn / Matplotlib chart.',
        sectionTimeLimitSeconds: null,
        defaultQuestionTimeSeconds: 600,
        questionCountLimit: null,
      },
    ],
    questions: [
      {
        id: 'ds-mcq-1',
        sectionId: 'sec-ds-mcq',
        type: 'mcq',
        category: 'pandas Basics',
        timeLimitSeconds: 60,
        question:
          'Which pandas method removes exact duplicate rows from a DataFrame df?',
        options: [
          'df.remove_null()',
          'df.drop_duplicates()',
          'df.unique_rows()',
          'df.dropna()',
        ],
        correctIndex: 1,
      },
      {
        id: 'ds-mcq-2',
        sectionId: 'sec-ds-mcq',
        type: 'mcq',
        category: 'Data Cleaning',
        timeLimitSeconds: 60,
        question:
          'When a numeric column has extreme outliers, which imputation value is generally safer to fill missing (NaN) values without skewing the data?',
        options: [
          'Maximum value',
          'Sum of the column',
          'Median',
          'Standard deviation',
        ],
        correctIndex: 2,
      },
      {
        id: 'ds-mcq-3',
        sectionId: 'sec-ds-mcq',
        type: 'mcq',
        category: 'numpy',
        timeLimitSeconds: 60,
        question:
          'Given arr = np.array([10, 20, 30, 40]), what does np.mean(arr) return?',
        options: ['20.0', '25.0', '30.0', '100'],
        correctIndex: 1,
      },
      {
        id: 'ds-mcq-4',
        sectionId: 'sec-ds-mcq',
        type: 'mcq',
        category: 'matplotlib & seaborn',
        timeLimitSeconds: 60,
        question:
          'Which Seaborn function is best suited for visualizing a correlation matrix across numeric DataFrame columns?',
        options: [
          'sns.countplot()',
          'sns.heatmap()',
          'sns.rugplot()',
          'sns.lineplot()',
        ],
        correctIndex: 1,
      },
      {
        id: 'ds-easy-colab-1',
        sectionId: 'sec-ds-easy-clean',
        type: 'datascience',
        category: 'Easy • Data Cleaning',
        timeLimitSeconds: 420,
        datasetFileName: 'student_scores_dirty.csv',
        datasetContent: SAMPLE_STUDENT_SCORES_CSV,
        question:
          'Load "student_scores_dirty.csv" and clean the dataset:\n1. Drop duplicate rows.\n2. Standardize the "City" column (strip extra whitespace and convert to Title Case).\n3. Fill missing values in "Score" with the median of non-null scores using pandas/numpy.\n4. Print:\nCleaned Rows: <row_count>\nAverage Score: <mean_score_2_decimals>',
        starterCode: `# Easy Data Cleaning Task on student_scores_dirty.csv\ndf_clean = df.drop_duplicates().copy()\ndf_clean["City"] = df_clean["City"].astype(str).str.strip().str.title()\n\n# Fill missing Score values with median and print Cleaned Rows + Average Score\n`,
        solutionCode: `import numpy as np\nimport pandas as pd\n\ndf = pd.read_csv("student_scores_dirty.csv")\ndf_clean = df.drop_duplicates().copy()\ndf_clean["City"] = df_clean["City"].astype(str).str.strip().str.title()\nmedian_score = np.nanmedian(df_clean["Score"])\ndf_clean["Score"] = df_clean["Score"].fillna(median_score)\nprint(f"Cleaned Rows: {len(df_clean)}")\nprint(f"Average Score: {df_clean['Score'].mean():.2f}")`,
        options: [],
        correctIndex: 0,
        testCases: [
          {
            id: 'tc-ds-easy-1',
            input: '',
            expectedOutput: 'Cleaned Rows: 10\nAverage Score: 80.00',
            isHidden: false,
          },
        ],
      },
      {
        id: 'ds-med-colab-2',
        sectionId: 'sec-ds-medium-eda',
        type: 'datascience',
        category: 'Medium • Data Cleaning & Aggregation',
        timeLimitSeconds: 600,
        datasetFileName: 'sales_dirty.csv',
        datasetContent: SAMPLE_DIRTY_DATASET_CSV,
        question:
          'Clean "sales_dirty.csv" and compute revenue metrics:\n1. Remove duplicate rows and strip/Title-Case "Region".\n2. Fill missing "DiscountPct" with 0, and fill missing "Units" and "UnitPrice" with their column medians.\n3. Create a column NetAmount = Units * UnitPrice * (1 - DiscountPct / 100).\n4. Print:\nRows: <count>\nTotal: <sum_net_amount_2_decimals>',
        starterCode: `# Medium Cleaning & Aggregation on sales_dirty.csv\ndf_clean = df.drop_duplicates().copy()\ndf_clean["Region"] = df_clean["Region"].astype(str).str.strip().str.title()\n\n# Impute missing Units, UnitPrice, DiscountPct and compute NetAmount\n`,
        solutionCode: `import numpy as np\nimport pandas as pd\n\ndf = pd.read_csv("sales_dirty.csv")\ndf_clean = df.drop_duplicates().copy()\ndf_clean["Region"] = df_clean["Region"].astype(str).str.strip().str.title()\ndf_clean["DiscountPct"] = df_clean["DiscountPct"].fillna(0)\ndf_clean["Units"] = df_clean["Units"].fillna(df_clean["Units"].median())\ndf_clean["UnitPrice"] = df_clean["UnitPrice"].fillna(df_clean["UnitPrice"].median())\ndf_clean["NetAmount"] = df_clean["Units"] * df_clean["UnitPrice"] * (1 - df_clean["DiscountPct"] / 100.0)\nprint(f"Rows: {len(df_clean)}")\nprint(f"Total: {df_clean['NetAmount'].sum():.2f}")`,
        options: [],
        correctIndex: 0,
        testCases: [
          {
            id: 'tc-ds-med-1',
            input: '',
            expectedOutput: 'Rows: 10\nTotal: 180440.00',
            isHidden: false,
          },
        ],
      },
      {
        id: 'ds-med-colab-3',
        sectionId: 'sec-ds-medium-eda',
        type: 'datascience',
        category: 'Medium • Seaborn & Matplotlib Visualization',
        timeLimitSeconds: 600,
        datasetFileName: 'sales_dirty.csv',
        datasetContent: SAMPLE_DIRTY_DATASET_CSV,
        question:
          'Using "sales_dirty.csv", clean duplicates and missing values, compute NetAmount by Region using groupby(), display the summary DataFrame, and create a Seaborn barplot (with Matplotlib title and axis labels) showing NetAmount per Region.',
        starterCode: `# Clean sales_dirty.csv and plot NetAmount by Region using seaborn & matplotlib\ndf_clean = df.drop_duplicates().copy()\ndf_clean["Region"] = df_clean["Region"].astype(str).str.strip().str.title()\ndf_clean["DiscountPct"] = df_clean["DiscountPct"].fillna(0)\ndf_clean["Units"] = df_clean["Units"].fillna(df_clean["Units"].median())\ndf_clean["UnitPrice"] = df_clean["UnitPrice"].fillna(df_clean["UnitPrice"].median())\ndf_clean["NetAmount"] = df_clean["Units"] * df_clean["UnitPrice"] * (1 - df_clean["DiscountPct"] / 100.0)\n\n# Group by Region and create sns.barplot(...) below\n`,
        solutionCode: `import pandas as pd\nimport matplotlib.pyplot as plt\nimport seaborn as sns\n\ndf = pd.read_csv("sales_dirty.csv").drop_duplicates().copy()\ndf["Region"] = df["Region"].astype(str).str.strip().str.title()\ndf["DiscountPct"] = df["DiscountPct"].fillna(0)\ndf["Units"] = df["Units"].fillna(df["Units"].median())\ndf["UnitPrice"] = df["UnitPrice"].fillna(df["UnitPrice"].median())\ndf["NetAmount"] = df["Units"] * df["UnitPrice"] * (1 - df["DiscountPct"] / 100.0)\nsummary = df.groupby("Region", as_index=False)["NetAmount"].sum()\nplt.figure(figsize=(7, 4))\nsns.barplot(data=summary, x="Region", y="NetAmount")\nplt.title("Net Sales by Region")\nplt.xlabel("Region")\nplt.ylabel("Net Amount")\nplt.tight_layout()\nplt.show()\nsummary`,
        options: [],
        correctIndex: 0,
        testCases: [],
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
      'Live coding verification paper with 2 Python 3 and 2 Java problems + automated sample & hidden test cases.',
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

export const SAMPLE_DATASCIENCE_SECTIONS: ExamSection[] = [
  {
    id: 'sec-ds-colab',
    title: 'Section 1: Data Cleaning & EDA (Colab Notebook)',
    description:
      'Use pandas, numpy, matplotlib, and seaborn to clean the uploaded CSV dataset and create visual insights.',
    sectionTimeLimitSeconds: null,
    defaultQuestionTimeSeconds: 600,
    questionCountLimit: null,
  },
];

export const SAMPLE_DATASCIENCE_QUESTIONS: ExamQuestion[] = [
  {
    id: 'ds-lab-cleaning-1',
    sectionId: 'sec-ds-colab',
    type: 'datascience',
    category: 'Data Cleaning (pandas & numpy)',
    timeLimitSeconds: 600,
    datasetFileName: 'sales_dirty.csv',
    datasetContent: SAMPLE_DIRTY_DATASET_CSV,
    question:
      'Load "sales_dirty.csv" in pandas and perform the following cleaning steps:\n1. Remove exact duplicate rows based on all columns.\n2. Standardize "Region" text (strip spaces and convert to Title Case).\n3. Fill missing "DiscountPct" values with 0, and fill missing numeric "Units" and "UnitPrice" values with their column medians using numpy/pandas.\n4. Compute "NetAmount = Units * UnitPrice * (1 - DiscountPct / 100)".\n5. Print the cleaned row count as "Rows: <count>" and total NetAmount rounded to 2 decimals as "Total: <amount>".',
    starterCode: `# Clean sales_dirty.csv using pandas & numpy\ndf_clean = df.drop_duplicates().copy()\ndf_clean["Region"] = df_clean["Region"].astype(str).str.strip().str.title()\n\n# Fill missing values and compute NetAmount\n`,
    solutionCode: `import numpy as np\nimport pandas as pd\n\ndf = pd.read_csv("sales_dirty.csv")\ndf_clean = df.drop_duplicates().copy()\ndf_clean["Region"] = df_clean["Region"].astype(str).str.strip().str.title()\ndf_clean["DiscountPct"] = df_clean["DiscountPct"].fillna(0)\ndf_clean["Units"] = df_clean["Units"].fillna(df_clean["Units"].median())\ndf_clean["UnitPrice"] = df_clean["UnitPrice"].fillna(df_clean["UnitPrice"].median())\ndf_clean["NetAmount"] = df_clean["Units"] * df_clean["UnitPrice"] * (1 - df_clean["DiscountPct"] / 100.0)\nprint(f"Rows: {len(df_clean)}")\nprint(f"Total: {df_clean['NetAmount'].sum():.2f}")`,
    options: [],
    correctIndex: 0,
    testCases: [
      {
        id: 'tc-ds-clean-1',
        input: '',
        expectedOutput: 'Rows: 10\nTotal: 180440.00',
        isHidden: false,
      },
    ],
  },
  {
    id: 'ds-lab-eda-2',
    sectionId: 'sec-ds-colab',
    type: 'datascience',
    category: 'Data Analysis & Visualization (matplotlib & seaborn)',
    timeLimitSeconds: 600,
    datasetFileName: 'sales_dirty.csv',
    datasetContent: SAMPLE_DIRTY_DATASET_CSV,
    question:
      'Using "sales_dirty.csv", clean duplicate rows & missing values, group NetAmount by Region, display the summary DataFrame, and plot a Seaborn bar chart (or Matplotlib plot) comparing total sales across regions.',
    starterCode: `# 1. Clean duplicates and missing values\ndf_clean = df.drop_duplicates().copy()\ndf_clean["Region"] = df_clean["Region"].astype(str).str.strip().str.title()\ndf_clean["DiscountPct"] = df_clean["DiscountPct"].fillna(0)\ndf_clean["Units"] = df_clean["Units"].fillna(df_clean["Units"].median())\ndf_clean["UnitPrice"] = df_clean["UnitPrice"].fillna(df_clean["UnitPrice"].median())\ndf_clean["NetAmount"] = df_clean["Units"] * df_clean["UnitPrice"] * (1 - df_clean["DiscountPct"] / 100.0)\n\n# 2. Group by Region and create a seaborn barplot + summary table\n`,
    solutionCode: `import pandas as pd\nimport matplotlib.pyplot as plt\nimport seaborn as sns\n\ndf = pd.read_csv("sales_dirty.csv").drop_duplicates().copy()\ndf["Region"] = df["Region"].astype(str).str.strip().str.title()\ndf["DiscountPct"] = df["DiscountPct"].fillna(0)\ndf["Units"] = df["Units"].fillna(df["Units"].median())\ndf["UnitPrice"] = df["UnitPrice"].fillna(df["UnitPrice"].median())\ndf["NetAmount"] = df["Units"] * df["UnitPrice"] * (1 - df["DiscountPct"] / 100.0)\nsummary = df.groupby("Region", as_index=False)["NetAmount"].sum()\nplt.figure(figsize=(7, 4))\nsns.barplot(data=summary, x="Region", y="NetAmount")\nplt.title("Net Sales by Region")\nplt.tight_layout()\nplt.show()`,
    options: [],
    correctIndex: 0,
    testCases: [],
  },
];

export function createSampleDataScienceSubjectPaper(
  examId: string,
  facultyName = 'Akshith Kumar',
  facultyEmail = 'akshithkumar@teksacademy.com'
): SubjectPaper {
  return {
    id: `subj-ds-colab-${Date.now().toString(36)}`,
    examId,
    subjectName: 'Data Science (Colab Lab)',
    description:
      'Hands-on Data Cleaning, Analysis, and Visualization lab powered by pandas, numpy, matplotlib, and seaborn.',
    facultyName,
    facultyEmail: facultyEmail.trim().toLowerCase(),
    defaultQuestionTimeSeconds: 600,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    paperStatus: 'live',
    isActive: true,
    createdAt: Date.now(),
    sections: SAMPLE_DATASCIENCE_SECTIONS.map((s) => ({ ...s })),
    questions: SAMPLE_DATASCIENCE_QUESTIONS.map((q) => ({
      ...q,
      testCases: q.testCases?.map((tc) => ({ ...tc })),
    })),
  };
}
