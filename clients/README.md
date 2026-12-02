# Client shops

One text file per shop. The file name is the shop's web address: `ritas-cakes.txt` becomes `/s/?slug=ritas-cakes`.

- Start a new one: `npm run new-shop -- "Rita's Cakes"` (creates a draft, `_ritas-cakes.txt`)
- Fill it in, then rename it to remove the leading underscore
- Check and publish: `npm run build` (it stops and points to the line if something is wrong)
- To change prices or sold-out items later, edit the file and run `npm run build` again

Files that start with `_` are drafts and are never published. Only `.txt` files are read.
