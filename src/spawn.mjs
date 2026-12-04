import { assignmentFrom, ROLES, SPECIALIST_BLACKLIST } from './policy.mjs';

const text = description => ({ type: 'string', required: true, description });
const paths = description => ({ type: 'array', required: true, items: { type: 'string' }, description });
export function specialistSpawn(base, cwd) {
  return {
    ...base,
    description: `${base.description} A specialist category and bounded assignment are required. Specialists may use any tool except the specialist blacklist; assign exact commands to limit bash.`,
    parameters: {
      ...base.parameters,
      specialist: { type: 'string', required: true, enum: ROLES, description: 'Domain responsible for this specific deliverable.' },
      assignment: {
        type: 'object', required: true, additionalProperties: false,
        properties: {
          task_id: { type: 'string', description: 'Optional native task ID for this deliverable. Its dependencies must be complete.' },
          deliverable: text('Concrete expected output.'),
          read_paths: paths('Allowed absolute paths or directories; no glob syntax.'),
          write_paths: paths('Allowed write paths; leave empty for read-only work.'),
          allowed_tools: { type: 'array', items: { type: 'string' }, description: `Optional. Omit or leave empty to allow every tool except the specialist blacklist (${SPECIALIST_BLACKLIST.join(', ')}). Pass a non-empty list to narrow the allowed tools to only those listed. send_message to the direct parent, report_specialist_result and the read-only skill tool are always available; do not list them.` },
          commands: { type: 'array', items: { type: 'string' }, description: 'Optional exact shell command strings. When non-empty, bash may run only these; when empty, bash is not limited to specific commands.' },
          reviewer: text('Lead or independent verifier responsible for checking this delivery.'),
          stop_when: text('Stop and report as soon as this condition holds.'),
        },
      },
    },
    async execute(args, exec) {
      const assignment = assignmentFrom(args, cwd(exec.agent));
      const prefix = `${assignment.role}-`;
      const name = args.name;
      if (typeof name !== 'string' || name.length > 32 || !name.startsWith(prefix) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(name.slice(prefix.length))) {
        throw new Error(`Use ${prefix}<task> as the specialist name (e.g. ${prefix}read-docs). Use lowercase letters, digits, and single hyphens, up to 32 characters total.`);
      }
      return base.execute({ ...args, specialistAssignment: assignment }, exec);
    },
  };
}
