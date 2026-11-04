
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEMO = {
  organizationId: 'demo_lakeview_organization',
  physiotherapistId: 'demo_miriam_therapist',
  patientUserId: 'demo_daniel_patient_user',
  patientId: 'demo_daniel_patient',
};

const exercises = [
  {
    id: 'demo_exercise_straight_leg_raise',
    title: 'Straight Leg Raise',
    description: 'A basic lower-limb strengthening exercise.',
    instructions:
      'Lie on your back with one knee bent and the other leg straight. Tighten the thigh of the straight leg, lift it gradually, pause briefly, then lower it with control.',
    bodyRegion: 'Knee',
    difficulty: 'BEGINNER',
    equipment: 'Exercise mat',
  },
  {
    id: 'demo_exercise_seated_knee_extension',
    title: 'Seated Knee Extension',
    description: 'A seated exercise for knee extension and quadriceps activation.',
    instructions:
      'Sit upright on a stable chair. Slowly straighten one knee, pause briefly, then return the foot to the floor with control.',
    bodyRegion: 'Knee',
    difficulty: 'BEGINNER',
    equipment: 'Stable chair',
  },
  {
    id: 'demo_exercise_glute_bridge',
    title: 'Glute Bridge',
    description: 'A floor-based exercise targeting the gluteal muscles.',
    instructions:
      'Lie on your back with knees bent and feet flat. Tighten your abdominal and gluteal muscles, lift your hips gradually, then lower them slowly.',
    bodyRegion: 'Hip',
    difficulty: 'BEGINNER',
    equipment: 'Exercise mat',
  },
  {
    id: 'demo_exercise_calf_raise',
    title: 'Standing Calf Raises',
    description: 'A standing exercise for calf muscle strengthening.',
    instructions:
      'Stand upright near a stable support. Slowly rise onto your toes, pause briefly, and lower your heels under control.',
    bodyRegion: 'Ankle',
    difficulty: 'BEGINNER',
    equipment: 'Stable support',
  },
  {
    id: 'demo_exercise_wall_slides',
    title: 'Wall Slides',
    description: 'A shoulder mobility exercise performed against a wall.',
    instructions:
      'Stand with your back near a wall. Place your arms against the wall in a comfortable position and gradually slide them upward, then return slowly.',
    bodyRegion: 'Shoulder',
    difficulty: 'BEGINNER',
    equipment: 'Wall',
  },
  {
    id: 'demo_exercise_cat_cow',
    title: 'Cat-Cow Stretch',
    description: 'A gentle movement exercise for spinal mobility.',
    instructions:
      'Start on your hands and knees. Gently round your back, then slowly move into a comfortable extended position. Move smoothly without forcing either position.',
    bodyRegion: 'Spine',
    difficulty: 'BEGINNER',
    equipment: 'Exercise mat',
  },
];

async function main() {
  console.log('Starting Physionest demo seed...');

  // 1. Create the organization.
  // Your current schema does not have a separate Clinic model.
  const organization = await prisma.organization.upsert({
    where: { id: DEMO.organizationId },
    create: {
      id: DEMO.organizationId,
      name: 'Lakeview Physiotherapy Group',
      slug: 'lakeview-physiotherapy',
      status: 'ACTIVE',
    },
    update: {},
  });

  console.log(`Organization ready: ${organization.name}`);

  // 2. Create the physiotherapist's database account.
  const therapist = await prisma.user.upsert({
    where: { id: DEMO.physiotherapistId },
    create: {
      id: DEMO.physiotherapistId,
      displayName: 'Miriam Achieng',
      email: null,
      firebaseUid: null,
      status: 'ACTIVE',
      platformRole: 'USER',
    },
    update: {},
  });

  // 3. Create the patient's database account.
  const patientUser = await prisma.user.upsert({
    where: { id: DEMO.patientUserId },
    create: {
      id: DEMO.patientUserId,
      displayName: 'Daniel Otieno',
      email: null,
      firebaseUid: null,
      status: 'ACTIVE',
      platformRole: 'USER',
    },
    update: {},
  });

  // 4. Enroll the physiotherapist in the organization.
  await prisma.organizationMembership.upsert({
    where: {
      userId_organizationId: {
        userId: therapist.id,
        organizationId: organization.id,
      },
    },
    create: {
      userId: therapist.id,
      organizationId: organization.id,
      role: 'PHYSIOTHERAPIST',
      status: 'ACTIVE',
    },
    update: {},
  });

  // 5. Enroll the patient in the organization.
  await prisma.organizationMembership.upsert({
    where: {
      userId_organizationId: {
        userId: patientUser.id,
        organizationId: organization.id,
      },
    },
    create: {
      userId: patientUser.id,
      organizationId: organization.id,
      role: 'PATIENT',
      status: 'ACTIVE',
    },
    update: {},
  });

  // 6. Create the patient's clinical profile.
  const patient = await prisma.patient.upsert({
    where: { id: DEMO.patientId },
    create: {
      id: DEMO.patientId,
      organizationId: organization.id,
      userId: patientUser.id,
      firstName: 'Daniel',
      lastName: 'Otieno',
    },
    update: {
      organizationId: organization.id,
      userId: patientUser.id,
      firstName: 'Daniel',
      lastName: 'Otieno',
    },
  });

  // 7. Link the patient to the physiotherapist.
  await prisma.careRelationship.upsert({
    where: {
      organizationId_patientId_therapistUserId: {
        organizationId: organization.id,
        patientId: patient.id,
        therapistUserId: therapist.id,
      },
    },
    create: {
      organizationId: organization.id,
      patientId: patient.id,
      therapistUserId: therapist.id,
      status: 'ACTIVE',
    },
    update: {
      status: 'ACTIVE',
    },
  });

  // 8. Create the exercise library entries.
  for (const exercise of exercises) {
    await prisma.exercise.upsert({
      where: { id: exercise.id },
      create: {
        ...exercise,
        organizationId: organization.id,
        status: 'ACTIVE',
      },
      update: {
        title: exercise.title,
        description: exercise.description,
        instructions: exercise.instructions,
        bodyRegion: exercise.bodyRegion,
        difficulty: exercise.difficulty,
        equipment: exercise.equipment,
        organizationId: organization.id,
        status: 'ACTIVE',
      },
    });
  }

  console.log('Demo seed completed successfully.');
  console.log({
    organization: organization.name,
    physiotherapist: therapist.displayName,
    patient: `${patient.firstName} ${patient.lastName}`,
    exercisesCreatedOrUpdated: exercises.length,
  });
}

main()
  .catch((error) => {
    console.error('Demo seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
