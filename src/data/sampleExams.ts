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
    title: 'TCRA',
    description:
      'Teks Career Readiness Assessment • Total Marks: 100 • Section A: AWS & Linux Fundamentals (30 Concept MCQs, 2 Marks Each) & Section B: Real-World Scenario-Based MCQs (10 MCQs, 4 Marks Each).',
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
    id: 'paavansai_teksacademy_com',
    name: 'Paavan Sai Sir',
    email: 'paavansai@teksacademy.com',
    subjectHint: 'AWS & Linux Fundamentals',
    createdAt: 1735689600200,
    createdBy: 'teksacademyd@gmail.com',
  },
];

export const SAMPLE_SUBJECTS: SubjectPaper[] = [
  {
    id: 'subj-tcra-aws-linux',
    examId: 'tcra-assessment',
    subjectName: 'AWS & Linux Fundamentals',
    description:
      'TCRA Official Question Paper (Total Marks: 100) — Section A: 30 Concept-Based MCQs (2 Marks Each) & Section B: 10 Real-World Scenario-Based MCQs (4 Marks Each).',
    facultyName: 'Paavan Sai Sir',
    facultyEmail: 'paavansai@teksacademy.com',
    defaultQuestionTimeSeconds: 60,
    maxQuestionsToServe: null,
    shuffleQuestions: false,
    maxAttemptsPerStudent: null,
    paperStatus: 'live',
    isActive: true,
    createdAt: 1735689600000,
    sections: [
      {
        id: 'sec-tcra-a',
        title: 'Section A: AWS & Linux Fundamentals — Concept-Based MCQs (2 Marks Each)',
        description: '30 Concept-Based Multiple Choice Questions (2 Marks Each = 60 Marks).',
        sectionTimeLimitSeconds: null,
        defaultQuestionTimeSeconds: 60,
        questionCountLimit: null,
      },
      {
        id: 'sec-tcra-b',
        title: 'Section B: Real-World Scenario-Based MCQs (4 Marks Each)',
        description: '10 Real-World Scenario-Based Multiple Choice Questions (4 Marks Each = 40 Marks).',
        sectionTimeLimitSeconds: null,
        defaultQuestionTimeSeconds: 90,
        questionCountLimit: null,
      },
    ],
    questions: [
      {
        id: 'tcra-q1',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'AWS EC2',
        timeLimitSeconds: 60,
        question: 'What is an Amazon EC2 instance?',
        options: [
          'A virtual server in the AWS cloud',
          'A database service',
          'A file storage service',
          'A monitoring service',
        ],
        correctIndex: 0,
      },
      {
        id: 'tcra-q2',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'AWS EC2',
        timeLimitSeconds: 60,
        question:
          'Which EC2 purchasing option is best suited for workloads that run continuously and require long-term cost savings?',
        options: [
          'On-Demand Instances',
          'Spot Instances',
          'Savings Plans or Reserved Instances',
          'Dedicated Hosts only',
        ],
        correctIndex: 2,
      },
      {
        id: 'tcra-q3',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon EBS',
        timeLimitSeconds: 60,
        question: 'What is the main purpose of Amazon EBS?',
        options: [
          'Persistent block storage for EC2 instances',
          'To distribute incoming traffic',
          'To manage user permissions',
          'To register domain names',
        ],
        correctIndex: 0,
      },
      {
        id: 'tcra-q4',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon EBS',
        timeLimitSeconds: 60,
        question:
          'What happens to the data stored on an EBS volume when an EC2 instance is stopped?',
        options: [
          'The data is automatically deleted',
          'The data remains available',
          'The data is moved to S3',
          'The volume becomes a snapshot',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q5',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'AWS IAM',
        timeLimitSeconds: 60,
        question: 'What is the primary purpose of AWS IAM?',
        options: [
          'To launch EC2 instances',
          'To control authentication and authorization',
          'To store files',
          'To monitor CPU utilization',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q6',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'AWS IAM',
        timeLimitSeconds: 60,
        question:
          'Which IAM feature allows an AWS service to temporarily access another AWS service without storing permanent access keys?',
        options: ['IAM User', 'IAM Group', 'IAM Role', 'Root User'],
        correctIndex: 2,
      },
      {
        id: 'tcra-q7',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon VPC',
        timeLimitSeconds: 60,
        question: 'What is the main purpose of an Amazon VPC?',
        options: [
          'To create an isolated virtual network',
          'To store application files',
          'To monitor resources',
          'To create IAM users',
        ],
        correctIndex: 0,
      },
      {
        id: 'tcra-q8',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon VPC',
        timeLimitSeconds: 60,
        question:
          'Which component allows resources in a public subnet to communicate with the internet?',
        options: [
          'NAT Gateway',
          'Internet Gateway',
          'Route 53',
          'Security Group',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q9',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Elastic Load Balancing',
        timeLimitSeconds: 60,
        question: 'What is the primary purpose of an Elastic Load Balancer?',
        options: [
          'To increase EC2 storage',
          'To distribute traffic across targets',
          'To create backups',
          'To manage IAM permissions',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q10',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Elastic Load Balancing',
        timeLimitSeconds: 60,
        question:
          'Which load balancer is best suited for HTTP and HTTPS traffic with path-based routing?',
        options: [
          'Network Load Balancer',
          'Application Load Balancer',
          'Gateway Load Balancer',
          'Classic Load Balancer only',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q11',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'AWS Auto Scaling',
        timeLimitSeconds: 60,
        question: 'What is the primary purpose of AWS Auto Scaling?',
        options: [
          'To auto-scale compute capacity on demand',
          'To create S3 buckets',
          'To manage DNS records',
          'To encrypt databases',
        ],
        correctIndex: 0,
      },
      {
        id: 'tcra-q12',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'AWS Lambda',
        timeLimitSeconds: 60,
        question: 'What is AWS Lambda?',
        options: [
          'A virtual machine service',
          'Serverless compute triggered by events',
          'A relational database',
          'A block storage service',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q13',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon S3',
        timeLimitSeconds: 60,
        question:
          'Which AWS service is commonly used to store objects such as images, videos, documents, and backups?',
        options: ['Amazon EBS', 'Amazon S3', 'Amazon EC2', 'Amazon IAM'],
        correctIndex: 1,
      },
      {
        id: 'tcra-q14',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon S3',
        timeLimitSeconds: 60,
        question:
          'Which S3 feature can automatically move objects to cheaper storage classes after a specified period?',
        options: [
          'Versioning',
          'Lifecycle rules',
          'Bucket policy',
          'Replication only',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q15',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon CloudFront',
        timeLimitSeconds: 60,
        question: 'What is the main purpose of Amazon CloudFront?',
        options: [
          'To manage IAM users',
          'To deliver content via edge locations',
          'To create EC2 instances',
          'To store relational data',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q16',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon EFS',
        timeLimitSeconds: 60,
        question: 'What is Amazon EFS mainly used for?',
        options: [
          'Shared file storage for multiple EC2 instances',
          'Object storage',
          'DNS management',
          'User authentication',
        ],
        correctIndex: 0,
      },
      {
        id: 'tcra-q17',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon Route 53',
        timeLimitSeconds: 60,
        question: 'What is the main purpose of Amazon Route 53?',
        options: [
          'Monitoring',
          'DNS and domain name management',
          'Block storage',
          'Serverless computing',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q18',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon RDS',
        timeLimitSeconds: 60,
        question: 'Which AWS service is designed for managed relational databases?',
        options: [
          'Amazon DynamoDB',
          'Amazon RDS',
          'Amazon S3',
          'Amazon CloudFront',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q19',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon DynamoDB',
        timeLimitSeconds: 60,
        question: 'Which of the following is a NoSQL database service?',
        options: ['Amazon RDS', 'Amazon DynamoDB', 'Amazon EBS', 'Amazon EFS'],
        correctIndex: 1,
      },
      {
        id: 'tcra-q20',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon CloudWatch',
        timeLimitSeconds: 60,
        question:
          'Which AWS service is primarily used to collect metrics, logs, and alarms?',
        options: [
          'AWS CloudTrail',
          'Amazon CloudWatch',
          'Amazon Route 53',
          'AWS IAM',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q21',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'AWS CloudTrail',
        timeLimitSeconds: 60,
        question:
          'Which AWS service records API activity and actions performed in an AWS account?',
        options: [
          'Amazon CloudWatch',
          'AWS CloudTrail',
          'Amazon SNS',
          'Amazon EBS',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q22',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Amazon SNS',
        timeLimitSeconds: 60,
        question: 'What is the primary purpose of Amazon SNS?',
        options: [
          'To send notifications to subscribers',
          'To launch EC2 instances',
          'To store objects',
          'To manage DNS',
        ],
        correctIndex: 0,
      },
      {
        id: 'tcra-q23',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Linux Commands',
        timeLimitSeconds: 60,
        question: 'Which Linux command displays the current working directory?',
        options: ['ls', 'pwd', 'cd', 'mkdir'],
        correctIndex: 1,
      },
      {
        id: 'tcra-q24',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Linux Commands',
        timeLimitSeconds: 60,
        question: 'Which Linux command is used to list files and directories?',
        options: ['pwd', 'ls', 'touch', 'grep'],
        correctIndex: 1,
      },
      {
        id: 'tcra-q25',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Linux Permissions',
        timeLimitSeconds: 60,
        question: 'Which command is used to change file permissions in Linux?',
        options: ['chown', 'chmod', 'passwd', 'ps'],
        correctIndex: 1,
      },
      {
        id: 'tcra-q26',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Linux Processes',
        timeLimitSeconds: 60,
        question: 'Which command displays currently running processes in Linux?',
        options: ['ps', 'cp', 'mv', 'cat'],
        correctIndex: 0,
      },
      {
        id: 'tcra-q27',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Linux Privileges',
        timeLimitSeconds: 60,
        question: 'What does the sudo command allow a Linux user to do?',
        options: [
          'Delete the operating system',
          'Run commands with elevated privileges',
          'Display only hidden files',
          'Change the IP address automatically',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q28',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Linux Commands',
        timeLimitSeconds: 60,
        question:
          'Which Linux command is commonly used to search for text inside a file?',
        options: ['grep', 'mkdir', 'rm', 'pwd'],
        correctIndex: 0,
      },
      {
        id: 'tcra-q29',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Linux Filesystem',
        timeLimitSeconds: 60,
        question:
          'Which Linux command displays disk space usage of mounted file systems?',
        options: ['free -m', 'df -h', 'ps aux', 'uname -a'],
        correctIndex: 1,
      },
      {
        id: 'tcra-q30',
        sectionId: 'sec-tcra-a',
        type: 'mcq',
        category: 'Linux Logs',
        timeLimitSeconds: 60,
        question:
          'Which Linux command is used to view the last few lines of a log file and continuously watch for new entries?',
        options: ['head -f', 'tail -f', 'cat -r', 'grep -d'],
        correctIndex: 1,
      },
      {
        id: 'tcra-q31',
        sectionId: 'sec-tcra-b',
        type: 'mcq',
        category: 'Scenario • IAM & S3',
        timeLimitSeconds: 90,
        question:
          'A developer working on an EC2 instance needs to access an S3 bucket. The company does not want to store permanent AWS access keys on the server. What is the best solution?',
        options: [
          'Use the root account credentials',
          'Attach an IAM role to the EC2 instance',
          'Make the S3 bucket completely public',
          'Store the access keys in a text file',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q32',
        sectionId: 'sec-tcra-b',
        type: 'mcq',
        category: 'Scenario • VPC Networking',
        timeLimitSeconds: 90,
        question:
          'An EC2 instance in a private subnet needs to download software updates from the internet but should not accept incoming internet connections. Which AWS component should be used?',
        options: [
          'Internet Gateway attached directly',
          'NAT Gateway',
          'Application Load Balancer',
          'Route 53',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q33',
        sectionId: 'sec-tcra-b',
        type: 'mcq',
        category: 'Scenario • Serverless',
        timeLimitSeconds: 90,
        question:
          'A company wants to automatically resize uploaded images whenever a new image is added to an S3 bucket. Which service is the best choice to run the processing code?',
        options: ['AWS Lambda', 'Amazon Route 53', 'Amazon EBS', 'AWS IAM'],
        correctIndex: 0,
      },
      {
        id: 'tcra-q34',
        sectionId: 'sec-tcra-b',
        type: 'mcq',
        category: 'Scenario • Storage',
        timeLimitSeconds: 90,
        question:
          'Three EC2 instances running Linux need simultaneous access to the same shared directory containing application files. Which AWS storage service is most suitable?',
        options: [
          'EBS attached separately to each instance',
          'Amazon EFS',
          'Amazon DynamoDB',
          'Amazon SNS',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q35',
        sectionId: 'sec-tcra-b',
        type: 'mcq',
        category: 'Scenario • Monitoring',
        timeLimitSeconds: 90,
        question:
          'A DevOps engineer wants an email alert whenever the CPU utilization of an EC2 instance exceeds 80%. Which combination should be used?',
        options: [
          'CloudWatch Alarm and Amazon SNS',
          'CloudTrail and EBS',
          'Route 53 and IAM',
          'S3 and EFS',
        ],
        correctIndex: 0,
      },
      {
        id: 'tcra-q36',
        sectionId: 'sec-tcra-b',
        type: 'mcq',
        category: 'Scenario • Linux Permissions',
        timeLimitSeconds: 90,
        question:
          'A developer receives a “Permission denied” error while trying to execute a shell script named deploy.sh. Which command can add execute permission for the file owner?',
        options: [
          'chmod u+x deploy.sh',
          'rm deploy.sh',
          'cat deploy.sh',
          'pwd deploy.sh',
        ],
        correctIndex: 0,
      },
      {
        id: 'tcra-q37',
        sectionId: 'sec-tcra-b',
        type: 'mcq',
        category: 'Scenario • Bastion Architecture',
        timeLimitSeconds: 90,
        question:
          'A production EC2 instance has a private IP address only. An administrator needs secure SSH access to it from the internet without assigning it a public IP. Which architecture is appropriate?',
        options: [
          'Use a bastion host in a public subnet',
          'Make the private instance public',
          'Use an S3 bucket',
          'Use CloudFront',
        ],
        correctIndex: 0,
      },
      {
        id: 'tcra-q38',
        sectionId: 'sec-tcra-b',
        type: 'mcq',
        category: 'Scenario • High Availability RDS',
        timeLimitSeconds: 90,
        question:
          'A company has an RDS database and wants a standby database in another Availability Zone for automatic failover during infrastructure failure. Which feature should be enabled?',
        options: [
          'Read Replica only',
          'Multi-AZ deployment',
          'CloudFront distribution',
          'S3 replication',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q39',
        sectionId: 'sec-tcra-b',
        type: 'mcq',
        category: 'Scenario • Scaling Architecture',
        timeLimitSeconds: 90,
        question:
          'An online shopping website experiences sudden traffic spikes during a festival sale. The company wants high availability, traffic distribution, and automatic addition of EC2 instances. Which architecture is most appropriate?',
        options: [
          'One large EC2 instance only',
          'ALB with Auto Scaling Group across AZs',
          'One EC2 instance with a larger EBS volume',
          'Store the entire application in Route 53',
        ],
        correctIndex: 1,
      },
      {
        id: 'tcra-q40',
        sectionId: 'sec-tcra-b',
        type: 'mcq',
        category: 'Scenario • Troubleshooting ELB',
        timeLimitSeconds: 90,
        question:
          'A production web application becomes unavailable. The EC2 instances are running, but the load balancer reports all targets as unhealthy. What should the administrator investigate first?',
        options: [
          'Target group health check config and port/path',
          'Delete all EC2 instances immediately',
          'Create a new IAM user',
          'Move all files to S3',
        ],
        correctIndex: 0,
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
