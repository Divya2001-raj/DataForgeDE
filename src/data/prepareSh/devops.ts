import { Problem } from '../types';

export const PREPARE_SH_DEVOPS_PROBLEMS: Problem[] = [
  {
    id: 'DE-OPS01',
    title: 'Recursive Keyword Finder',
    track: 'Data Engineering',
    difficulty: 'Easy',
    topic: 'DevOps · Shell',
    companies: ['X'],
    sourceTag: 'Candidate-Reported',
    origin: 'prepare.sh',
    prepareSection: 'DevOps',
    executionFlag: 'Local / Scenario Verification',
    prompt: 'Recursively search a data-pipelines directory for all case-insensitive occurrences of "RETRY_POLICY" inside .py and .sql files, printing file paths and line numbers while skipping .git and __pycache__.',
    constraints: [
      'Must work on standard Linux/POSIX shells without external dependencies.',
      'Exclude binary/VCS folders (.git, __pycache__, node_modules).',
      'Return matching filename, line number, and matching line text.',
    ],
    examples: [
      {
        input: 'dir=pipelines/  keyword="RETRY_POLICY"  exts=.py,.sql',
        output: 'pipelines/ingest.py:42:RETRY_POLICY = 3\npipelines/load.sql:11:-- retry_policy: exponential',
      },
    ],
    hints: [
      'Use grep -rnIi with --include and --exclude-dir flags.',
      'ripgrep (rg -n -i -g "*.py" -g "*.sql") is even faster if installed.',
    ],
    editorial: 'Combining grep -rnIi with explicit --include globs and --exclude-dir skips large artifacts and keeps searches deterministic across CI runners.',
    starterCode: '# DE-OPS01: Recursive Keyword Finder\n# Write a shell command or ripgrep command:\n\n',
    solutionCode:
      'grep -rnIi --include="*.py" --include="*.sql" --exclude-dir=".git" --exclude-dir="__pycache__" "RETRY_POLICY" pipelines/\n# Faster alternative with ripgrep:\nrg -ni --glob "*.{py,sql}" "RETRY_POLICY" pipelines/',
    scenarioPoints: [
      'Searches recursively with line numbers (-rn)',
      'Performs case-insensitive match (-i) and skips binaries (-I)',
      'Filters extensions to .py and .sql only',
      'Excludes .git and __pycache__ directories',
    ],
  },
  {
    id: 'DE-OPS02',
    title: 'Docker Multi-Architecture Image',
    track: 'Data Engineering',
    difficulty: 'Medium',
    topic: 'DevOps · Docker',
    companies: ['Accenture'],
    sourceTag: 'Candidate-Reported',
    origin: 'prepare.sh',
    prepareSection: 'DevOps',
    executionFlag: 'Local / Scenario Verification',
    prompt: 'Build and push a single tagged Python ETL Docker image supporting both linux/amd64 (EC2/EKS nodes) and linux/arm64 (Apple Silicon / AWS Graviton) using Docker Buildx.',
    constraints: [
      'Produce a single manifest list tagged registry.example.com/de/etl:1.4.0.',
      'Leverage layer caching and avoid running architecture-specific tags manually.',
      'Explain QEMU emulation or native builder considerations.',
    ],
    examples: [
      {
        input: 'Platforms: linux/amd64, linux/arm64  Tag: registry.example.com/de/etl:1.4.0',
        output: 'Multi-arch OCI manifest pushed containing both amd64 and arm64 digests.',
      },
    ],
    hints: [
      'Create a docker-container buildx builder before running docker buildx build --platform.',
      'Use --push because local docker daemon cannot load multi-arch manifest lists directly.',
    ],
    editorial: 'Docker Buildx creates a multi-platform OCI manifest list so Graviton and x86 nodes pull their native image transparently under one tag.',
    starterCode: '# DE-OPS02: Docker Multi-Architecture Image\n# Write the docker buildx commands:\n\n',
    solutionCode:
      'docker buildx create --name de-builder --use\ndocker buildx inspect --bootstrap\ndocker buildx build \\\n  --platform linux/amd64,linux/arm64 \\\n  -t registry.example.com/de/etl:1.4.0 \\\n  --push .\ndocker buildx imagetools inspect registry.example.com/de/etl:1.4.0',
    scenarioPoints: [
      'Creates/uses a docker-container buildx builder',
      'Specifies --platform linux/amd64,linux/arm64',
      'Uses --push to publish combined OCI manifest list',
      'Verifies manifest architectures with imagetools inspect',
    ],
  },
  {
    id: 'DE-OPS03',
    title: 'Debug SSH Lockout',
    track: 'Data Engineering',
    difficulty: 'Hard',
    topic: 'DevOps · Linux/SSH',
    companies: ['TCS'],
    sourceTag: 'Candidate-Reported',
    origin: 'prepare.sh',
    prepareSection: 'DevOps',
    executionFlag: 'Local / Scenario Verification',
    prompt: 'After hardening /etc/ssh/sshd_config on a production ETL jump host, engineers receive "Permission denied (publickey)" and cannot SSH in. Walk through systematic diagnosis and safe recovery without permanently disabling SSH security.',
    constraints: [
      'Check client-side verbose logs, permissions, and key match first.',
      'Use out-of-band console / AWS SSM Session Manager if SSH is completely locked.',
      'Validate sshd_config syntax before reloading sshd.',
    ],
    examples: [
      {
        input: 'ssh -i ~/.ssh/prod.pem ubuntu@bastion -> Permission denied (publickey)',
        output: 'Root cause isolated (e.g., ~/.ssh permissions 777 or sshd_config typo), fixed, validated via sshd -t, and verified in a second session.',
      },
    ],
    hints: [
      'StrictModes rejects authorized_keys if ~/.ssh is not 700 or authorized_keys is not 600.',
      'Always keep an existing SSH session open and test sshd -t before reloading.',
    ],
    editorial: 'Always debug with ssh -vvv, inspect server logs (/var/log/auth.log or journalctl -u sshd), use SSM/serial console for lockout recovery, verify permissions (700/600), and test sshd -t before reload.',
    starterCode: '# DE-OPS03: Debug SSH Lockout\n# Outline your diagnostic & recovery commands:\n\n',
    solutionCode:
      '# 1. Client-side verbose diagnosis\nssh -vvv -i ~/.ssh/prod.pem ubuntu@bastion\n\n# 2. Recover via AWS SSM / cloud serial console if locked out\nsudo journalctl -u sshd -n 50 --no-pager\n\n# 3. Verify StrictModes ownership and permissions\nchmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys\nchown -R ubuntu:ubuntu ~/.ssh\n\n# 4. Validate config syntax BEFORE reloading\nsudo sshd -t && sudo systemctl reload sshd',
    scenarioPoints: [
      'Runs client verbose trace (ssh -vvv)',
      'Uses out-of-band recovery (SSM / serial console)',
      'Checks ~/.ssh (700) and authorized_keys (600) permissions + ownership',
      'Checks server logs (auth.log / journalctl -u sshd)',
      'Validates config with sshd -t before reload and verifies in new session',
    ],
  },
];
