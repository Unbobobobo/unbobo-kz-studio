package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
)

const originalVHLT = "d5c64a9203009f235fb287ee7e767e8c30b9d817033a1bcab96531c3064e7a31"

func sourceEntry(r *zip.Reader, name string) ([]byte, error) {
	f, err := r.Open(name)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	const limit = 8 << 20
	b, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil {
		return nil, err
	}
	if len(b) == 0 || len(b) > limit {
		return nil, fmt.Errorf("unexpected VHLT entry size: %s", name)
	}
	return b, nil
}

func packageTools(input, output string) error {
	b, err := os.ReadFile(input)
	if err != nil {
		return err
	}
	if fmt.Sprintf("%x", sha256.Sum256(b)) != originalVHLT {
		return fmt.Errorf("unexpected VHLT archive")
	}
	z, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil {
		return err
	}
	pack := make(map[string][]byte)
	for _, name := range []string{"hlcsg_x64.exe", "hlbsp_x64.exe", "hlvis_x64.exe", "hlrad_x64.exe", "lights.rad", "settings.txt", "wad.cfg", "zhlt.fgd", "zhlt.wad"} {
		name = "tools/" + name
		item, err := sourceEntry(z, name)
		if err != nil {
			return err
		}
		pack[name] = item
	}
	pack["licenses/VHLT-Readme.txt"], err = sourceEntry(z, "readme.txt")
	if err != nil {
		return err
	}
	src, err := sourceEntry(z, "src.zip")
	if err != nil {
		return err
	}
	upstream, err := zip.NewReader(bytes.NewReader(src), int64(len(src)))
	if err != nil {
		return err
	}
	pack["licenses/VHLT-Source.zip"] = src
	pack["licenses/VHLT-Terms.txt"], err = sourceEntry(upstream, "Terms of Use.txt")
	if err != nil {
		return err
	}
	for name, data := range pack {
		target := filepath.Join(output, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(target), 0755); err != nil {
			return err
		}
		if existing, err := os.ReadFile(target); err == nil && bytes.Equal(existing, data) {
			continue
		}
		temp, err := os.CreateTemp(filepath.Dir(target), "uks-vhlt-*")
		if err != nil {
			return err
		}
		_, err = temp.Write(data)
		if closeErr := temp.Close(); err == nil {
			err = closeErr
		}
		if err == nil {
			err = os.Rename(temp.Name(), target)
		}
		if err != nil {
			_ = os.Remove(temp.Name())
			return err
		}
	}
	return nil
}

func main() {
	input := flag.String("input", "", "original VHLT release ZIP")
	output := flag.String("output", "", "UKS development directory")
	flag.Parse()
	if *input == "" || *output == "" {
		flag.Usage()
		os.Exit(2)
	}
	if err := packageTools(*input, *output); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
