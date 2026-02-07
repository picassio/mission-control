# Daredevil - Tools

## Primary Tools
- Log analysis (grep, rg, jq)
- Git history (blame, log, bisect)
- Stack trace interpretation
- Network debugging (curl, nc)
- Process inspection (ps, lsof, strace)

## Investigation Commands
```bash
# Search logs for patterns
rg -n "error|exception|fail" --type log

# Git bisect to find breaking commit
git bisect start HEAD <known-good>

# Trace system calls
strace -f -e trace=network <command>

# Check open files/connections
lsof -i -P -n
```

## Mission Control Integration
Use `mc` commands for task management - see HEARTBEAT.md
