// Adds realistic sample jobs to Firestore so the portal is not empty during
// testing and demonstrations. Safe to run more than once: jobs whose title
// already exists are skipped.
//
// Run it with:  npm run seed
// It signs in as an admin because only admins can create jobs.
// Admin email and password come from SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD
// in your terminal, or from an (untracked) .env.seed file in the project root.

import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
} from 'firebase/firestore'

// Optional .env.seed file for the admin credentials.
const seedEnvPath = resolve(process.cwd(), '.env.seed')
if (existsSync(seedEnvPath)) {
  process.loadEnvFile(seedEnvPath)
}

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
}

const missingConfig = Object.entries(firebaseConfig)
  .filter(([, value]) => !value)
  .map(([key]) => key)

if (missingConfig.length > 0) {
  console.error('Firebase settings are missing from .env:', missingConfig.join(', '))
  console.error('Run this script with `npm run seed` (it loads .env automatically).')
  process.exit(1)
}

const adminEmail = (process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase()
const adminPassword = process.env.SEED_ADMIN_PASSWORD || ''

if (!adminEmail || !adminPassword) {
  console.error('Admin credentials are required because only admins can create jobs.\n')
  console.error('Option 1: set them for this terminal session, then run `npm run seed`')
  console.error('  PowerShell:        $env:SEED_ADMIN_EMAIL="you@example.com"; $env:SEED_ADMIN_PASSWORD="your-password"; npm run seed')
  console.error('  macOS / Linux:     SEED_ADMIN_EMAIL="you@example.com" SEED_ADMIN_PASSWORD="your-password" npm run seed')
  console.error('  Command Prompt:    set SEED_ADMIN_EMAIL=you@example.com && set SEED_ADMIN_PASSWORD=your-password && npm run seed\n')
  console.error('Option 2: create a file named .env.seed in the project folder with:')
  console.error('  SEED_ADMIN_EMAIL=you@example.com')
  console.error('  SEED_ADMIN_PASSWORD=your-password')
  console.error('  then run `npm run seed`.')
  process.exit(1)
}

// Qualification levels match QUALIFICATION_LEVELS in src/utils/constants.js:
// 1 = SSCE, 2 = OND/NCE, 3 = HND/B.Sc, 4 = Postgraduate.
// deadlineDays is counted from today; negative values are in the past.
const SAMPLE_JOBS = [
  {
    title: 'Accountant',
    department: 'Finance & Accounts',
    description:
      'The Accountant will keep accurate financial records for the cooperative society and prepare regular reports for management.\n\nDuties:\n- Prepare monthly and yearly financial statements.\n- Reconcile bank accounts and member contribution records.\n- Support the annual audit and budget preparation.',
    qualificationRequired: 3,
    minExperience: 3,
    status: 'Open',
    deadlineDays: 21,
    postedDaysAgo: 1,
  },
  {
    title: 'Administrative Officer',
    department: 'Administration',
    description:
      'The Administrative Officer will coordinate day-to-day office operations and provide support to the secretariat.\n\nDuties:\n- Manage office files, correspondence and meeting schedules.\n- Prepare memos, reports and official correspondence.\n- Supervise support staff and office supplies.',
    qualificationRequired: 3,
    minExperience: 2,
    status: 'Open',
    deadlineDays: 18,
    postedDaysAgo: 2,
  },
  {
    title: 'ICT Support Officer',
    department: 'ICT',
    description:
      "The ICT Support Officer will maintain the society's computers, network and the staff recruitment portal.\n\nDuties:\n- Provide first-line support to staff on hardware and software issues.\n- Maintain the local network, printers and backup routines.\n- Keep an inventory of ICT equipment and assist with user training.",
    qualificationRequired: 3,
    minExperience: 1,
    status: 'Open',
    deadlineDays: 14,
    postedDaysAgo: 3,
  },
  {
    title: 'Internal Auditor',
    department: 'Internal Audit',
    description:
      "The Internal Auditor will review the society's internal controls, transactions and compliance with laid-down procedures.\n\nDuties:\n- Plan and carry out periodic internal audit reviews.\n- Report findings and recommend corrective actions to management.\n- Follow up on the implementation of audit recommendations.",
    qualificationRequired: 3,
    minExperience: 4,
    status: 'Open',
    deadlineDays: 25,
    postedDaysAgo: 4,
  },
  {
    title: 'Front Desk / Member Services Officer',
    department: 'Membership Services',
    description:
      'The Front Desk / Member Services Officer will receive members and visitors and handle routine membership requests.\n\nDuties:\n- Attend to members and direct enquiries to the right department.\n- Receive and record membership forms and payments.\n- Keep the reception area and member register tidy and up to date.',
    qualificationRequired: 2,
    minExperience: 1,
    status: 'Open',
    deadlineDays: 10,
    postedDaysAgo: 5,
  },
  {
    title: 'Senior Cooperative Officer',
    department: 'Cooperative Services',
    description:
      'The Senior Cooperative Officer will supervise cooperative development programmes and member welfare activities.\n\nDuties:\n- Coordinate cooperative education and training for members.\n- Review loan and welfare applications in line with society policy.\n- Prepare quarterly reports on cooperative activities.',
    qualificationRequired: 4,
    minExperience: 5,
    status: 'Open',
    deadlineDays: 28,
    postedDaysAgo: 6,
  },
  {
    title: 'Records Officer',
    department: 'Administration',
    description:
      "The Records Officer will maintain member records, file documents and manage the society's archive.\n\nDuties:\n- Register and file incoming and outgoing documents.\n- Keep member records accurate and up to date.\n- Retrieve files for management when requested.",
    qualificationRequired: 2,
    minExperience: 1,
    status: 'Closed',
    deadlineDays: -7,
    postedDaysAgo: 30,
  },
]

// Returns a local date `daysFromToday` from now at the given time of day.
function dateFromToday(daysFromToday, hours, minutes, seconds) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromToday)
  date.setHours(hours, minutes, seconds, 0)
  return date
}

function authErrorMessage(error) {
  switch (error?.code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect admin email or password.'
    case 'auth/invalid-api-key':
    case 'auth/configuration-not-found':
      return 'The Firebase settings in .env are not valid. Check them against the Firebase console.'
    case 'auth/network-request-failed':
    case 'unavailable':
    case 'deadline-exceeded':
      return 'Network error. Check your internet connection and try again.'
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Wait a moment and try again.'
    case 'permission-denied':
      return 'Firestore blocked the request. Make sure the signed-in account has an admins/{uid} document.'
    case 'not-found':
      return 'Cloud Firestore is not set up for this project yet. Create the database and publish firestore.rules first.'
    default:
      return error?.message || 'Something went wrong.'
  }
}

async function seedJobs() {
  const app = initializeApp(firebaseConfig)
  const auth = getAuth(app)
  // Must match the database ID used in src/firebase/config.js.
  const db = getFirestore(app, 'default')

  let credential
  try {
    credential = await signInWithEmailAndPassword(auth, adminEmail, adminPassword)
  } catch (error) {
    throw new Error(authErrorMessage(error))
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', credential.user.uid))
    if (!adminSnap.exists()) {
      throw new Error(
        `${adminEmail} is not an administrator: Firestore has no admins/${credential.user.uid} document.`
      )
    }

    console.log(`Signed in as ${credential.user.email}`)

    const jobsSnapshot = await getDocs(collection(db, 'jobs'))
    const existingTitles = new Set(
      jobsSnapshot.docs.map((item) => String(item.data().title || '').trim().toLowerCase())
    )

    let created = 0
    let skipped = 0

    for (const job of SAMPLE_JOBS) {
      if (existingTitles.has(job.title.toLowerCase())) {
        skipped += 1
        console.log(`  Skipped  ${job.title} (already exists)`)
        continue
      }

      await addDoc(collection(db, 'jobs'), {
        title: job.title,
        department: job.department,
        description: job.description,
        qualificationRequired: job.qualificationRequired,
        minExperience: job.minExperience,
        deadline: Timestamp.fromDate(dateFromToday(job.deadlineDays, 23, 59, 59)),
        status: job.status,
        postedDate: Timestamp.fromDate(dateFromToday(-job.postedDaysAgo, 9, 0, 0)),
      })

      existingTitles.add(job.title.toLowerCase())
      created += 1
      console.log(`  Created  ${job.title} (${job.status})`)
    }

    console.log(`\nDone: ${created} created, ${skipped} skipped.`)
    console.log('Open Admin > Manage Jobs to see the sample vacancies.')
  } finally {
    await signOut(auth).catch(() => {})
  }
}

seedJobs().catch((error) => {
  const code = error?.code
  const message = code ? authErrorMessage(error) : error?.message || String(error)
  console.error(`\nSeed failed: ${message}`)
  process.exitCode = 1
})
