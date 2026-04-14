import chalk from "chalk";

let verboseMode = false;

export function setVerbose(v: boolean): void {
  verboseMode = v;
}

export function log(message: string): void {
  console.log(message);
}

export function verbose(message: string): void {
  if (verboseMode) {
    console.log(chalk.dim(`  [v] ${message}`));
  }
}

export function warn(message: string): void {
  console.log(chalk.yellow(`  ! ${message}`));
}

export function error(message: string): void {
  console.error(chalk.red(`  ERROR: ${message}`));
}

export function success(message: string): void {
  console.log(chalk.green(`  + ${message}`));
}

export function info(message: string): void {
  console.log(chalk.cyan(`  i ${message}`));
}

export function progress(current: number, total: number, label: string): void {
  const pct = Math.round((current / total) * 100);
  const bar = "=".repeat(Math.floor(pct / 5)).padEnd(20, " ");
  process.stdout.write(`\r  [${bar}] ${pct}% ${label}`);
  if (current === total) {
    process.stdout.write("\n");
  }
}
