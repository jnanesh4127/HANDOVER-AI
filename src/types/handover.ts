export type UserRole =
  | 'Super Admin'
  | 'Organization Admin'
  | 'Manager'
  | 'Outgoing Member'
  | 'Successor';

export type OrganizationType =
  | 'Company'
  | 'College'
  | 'Technical Club'
  | 'NGO'
  | 'Startup'
  | 'Government Department'
  | 'Other';

export type DomainCategory =
  | 'Education'
  | 'Employee'
  | 'Social Welfare'
  | 'Organizations';

export type HandoverStatus =
  | 'draft'
  | 'in_review'
  | 'changes_requested'
  | 'approved'
  | 'archived';

export type TaskStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Blocked'
  | 'Completed';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  profilePhoto?: string;
  role: UserRole;
  department?: string;
  organizationIds: string[];
  createdAt: string;
  emailVerified?: boolean;
}

export interface Organization {
  organizationId: string;
  name: string;
  type: OrganizationType;
  domainCategory: DomainCategory;
  description: string;
  logoUrl?: string;
  ownerId: string;
  adminIds: string[];
  memberIds: string[];
  departments: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface OrganizationMember {
  uid: string;
  name: string;
  role: UserRole;
  department?: string;
  joinedAt: string;
}

export interface OrganizationTemplate {
  templateId: string;
  orgType: OrganizationType;
  domainCategory: DomainCategory;
  name: string;
  description: string;
  defaultResponsibilities: Array<{
    title: string;
    description: string;
    priority: PriorityLevel;
    frequency: string;
  }>;
  defaultTasks: Array<{
    title: string;
    description: string;
    priority: PriorityLevel;
  }>;
  requiredDocuments: string[];
}

export interface Handover {
  handoverId: string;
  organizationId: string;
  ownerId: string;
  authorizedUids: string[];
  title: string;
  department: string;
  category: string;
  domainCategory: DomainCategory;
  description: string;
  outgoingUserId: string;
  outgoingName: string;
  outgoingContact: string;
  successorUserId: string;
  successorName: string;
  successorContact: string;
  managerUserId: string;
  managerName: string;
  status: HandoverStatus;
  completenessScore: number;
  readinessScore: number;
  riskScore: number;
  successorAccepted: boolean;
  successorAcceptedAt?: string;
  dependenciesUnderstood?: boolean;
  contactsIdentifiedCount?: number;
  expectedDocumentsCount?: number;
  expectedContactsCount?: number;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Responsibility {
  responsibilityId: string;
  handoverId: string;
  organizationId: string;
  ownerId: string;
  authorizedUids: string[];
  title: string;
  description: string;
  priority: PriorityLevel;
  frequency: string;
  status: 'Pending' | 'Reviewed' | 'Acknowledged' | 'Active';
  createdAt: string;
}

export interface HandoverTask {
  taskId: string;
  handoverId: string;
  organizationId: string;
  ownerId: string;
  authorizedUids: string[];
  title: string;
  description: string;
  assignedTo: string;
  dueDate: string;
  priority: PriorityLevel;
  status: TaskStatus;
  dependencies: string[];
  comments?: Array<{ id: string; author: string; text: string; createdAt: string }>;
  attachments?: string[];
  acknowledgedBySuccessor: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HandoverDocument {
  documentId: string;
  handoverId: string;
  organizationId: string;
  ownerId: string;
  authorizedUids: string[];
  fileName: string;
  fileType: string;
  storagePath: string;
  uploadedBy: string;
  extractedContent: string;
  extractedSummary?: string;
  sourceSections?: string[];
  verified: boolean;
  reviewedBySuccessor: boolean;
  createdAt: string;
}

export interface TaskDependency {
  dependencyId: string;
  handoverId: string;
  organizationId: string;
  ownerId: string;
  authorizedUids: string[];
  sourceTaskId: string;
  targetTaskId: string;
  relationship: string;
  riskLevel: PriorityLevel;
  aiExplanation?: string;
  createdAt: string;
}

export interface KnowledgeGap {
  gapId: string;
  handoverId: string;
  organizationId: string;
  ownerId: string;
  authorizedUids: string[];
  title: string;
  description: string;
  severity: PriorityLevel;
  assignedOwner: string;
  recommendation: string;
  status: 'unresolved' | 'resolved';
  createdAt: string;
  updatedAt: string;
}

export interface Approval {
  approvalId: string;
  handoverId: string;
  organizationId: string;
  ownerId: string;
  authorizedUids: string[];
  reviewerId: string;
  reviewerName: string;
  stage: 'submitted' | 'successor_acknowledged' | 'manager_approved' | 'changes_requested' | 'archived';
  decision: 'Submitted' | 'Acknowledged' | 'Approved' | 'Changes Requested' | 'Archived';
  comments: string;
  createdAt: string;
}

export interface ChatMessage {
  messageId: string;
  handoverId: string;
  organizationId: string;
  userId: string;
  authorizedUids: string[];
  language: 'en' | 'kn';
  question: string;
  answer: string;
  sourceReferences: string[];
  grounded?: boolean;
  createdAt: string;
}

export interface ActivityLog {
  logId: string;
  organizationId: string;
  handoverId?: string;
  userId: string;
  userName: string;
  authorizedUids: string[];
  action: string;
  category?: string;
  timestamp: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceRef: string;
}

export interface PracticeResult {
  resultId: string;
  handoverId: string;
  organizationId: string;
  userId: string;
  authorizedUids: string[];
  score: number;
  totalQuestions: number;
  answers: string[];
  createdAt: string;
}

export interface NotificationItem {
  notificationId: string;
  organizationId: string;
  userId: string;
  handoverId?: string;
  title: string;
  message: string;
  type: 'deadline' | 'gap' | 'review' | 'approval' | 'question' | 'task';
  read: boolean;
  createdAt: string;
}

export interface ExtractedKnowledge {
  summary: string;
  extractedTextPreview: string;
  responsibilities: Array<{
    title: string;
    description: string;
    priority: PriorityLevel;
    frequency: string;
    sourceRef: string;
  }>;
  pendingActivities: Array<{
    title: string;
    description: string;
    dueDate?: string;
    priority: PriorityLevel;
    assignedTo?: string;
    sourceRef: string;
  }>;
  importantDecisions: Array<{
    title: string;
    decision: string;
    date?: string;
    context?: string;
    sourceRef: string;
  }>;
  dependencies: Array<{
    sourceTitle: string;
    targetTitle: string;
    relationship: string;
    riskLevel: PriorityLevel;
    sourceRef: string;
  }>;
  contacts: Array<{
    name: string;
    role: string;
    contact?: string;
    sourceRef: string;
  }>;
  operationalProcedures: Array<{
    title: string;
    steps: string;
    sourceRef: string;
  }>;
  recommendedNextActions: string[];
  potentialRisks: Array<{
    title: string;
    severity: PriorityLevel;
    explanation: string;
    sourceRef: string;
  }>;
}
