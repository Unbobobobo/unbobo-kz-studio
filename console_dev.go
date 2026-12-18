//go:build !windows

package main

import "os/exec"

func hideCompiler(cmd *exec.Cmd) {}
