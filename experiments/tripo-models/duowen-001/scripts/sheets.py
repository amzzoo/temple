from PIL import Image
S=Image.new('RGB',(2400,1600))
for i in range(4): S.paste(Image.open(f'd_{i}.jpg'),(600*i,0));S.paste(Image.open(f'e_{i}.jpg').resize((600,600)),(600*i,1000))
S.save('views-day.jpg',quality=92);S=Image.new('RGB',(1400,1000));[S.paste(Image.open(f'h_{i}.jpg'),(700*i,0)) for i in (0,1)];S.save('heaven.jpg',quality=93)
S=Image.new('RGB',(1800,1000));[S.paste(Image.open(f'{k}_0.jpg'),(600*i,0)) for i,k in enumerate('nmf')];S.save('levels.jpg',quality=92)
