"""
Evaluation Script untuk Cat Breed Classifier
Author: Cat Breed Classifier Team

Usage:
    python backend/training/evaluate.py --checkpoint backend/training/checkpoints/best_model.pth --data_dir data/test
"""

import torch
import torch.nn as nn
import argparse
import sys
from pathlib import Path
from tqdm import tqdm
import json
import warnings
warnings.filterwarnings('ignore')

# Add parent directory to path
sys.path.append(str(Path(__file__).parent.parent.parent))

from models.convnext_classifier import ConvNeXtCatClassifier
from backend.training.dataset import CatBreedDataset, get_val_transforms
from backend.training.utils import (
    plot_confusion_matrix,
    calculate_metrics,
    print_metrics,
    save_metrics,
    visualize_predictions,
    plot_class_distribution
)


class Evaluator:
    """Model evaluator class"""
    
    def __init__(self, config):
        self.config = config
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        
        print(f"\n{'='*60}")
        print(f"Evaluation Configuration")
        print(f"{'='*60}")
        print(f"Device: {self.device}")
        print(f"Checkpoint: {config['checkpoint']}")
        print(f"Data Directory: {config['data_dir']}")
        print(f"{'='*60}\n")
        
        # Create output directory
        self.output_dir = Path(config['output_dir'])
        self.output_dir.mkdir(parents=True, exist_ok=True)
        
    def load_model(self, checkpoint_path: str, num_classes: int, class_names: list):
        """Load model from checkpoint"""
        
        print("Loading model...")
        
        # Initialize model
        self.model = ConvNeXtCatClassifier(
            num_classes=num_classes,
            pretrained=False  # We're loading trained weights
        )
        
        # Override class names
        self.model.classes = class_names
        
        # Load checkpoint
        checkpoint = torch.load(checkpoint_path, map_location=self.device)
        self.model.load_state_dict(checkpoint['model_state_dict'])
        
        self.model = self.model.to(self.device)
        self.model.eval()
        
        # Print checkpoint info
        if 'epoch' in checkpoint:
            print(f"Loaded checkpoint from epoch {checkpoint['epoch']}")
        if 'val_acc' in checkpoint:
            print(f"Checkpoint validation accuracy: {checkpoint['val_acc']:.2f}%")
        
        print(f"Model loaded successfully!")
        
    def evaluate(self, dataloader, class_names):
        """
        Evaluate model on dataset
        
        Returns:
            accuracy, all_predictions, all_labels, all_images
        """
        
        print(f"\n{'='*60}")
        print("Starting Evaluation")
        print(f"{'='*60}\n")
        
        criterion = nn.CrossEntropyLoss()
        
        total_loss = 0.0
        correct = 0
        total = 0
        
        all_preds = []
        all_labels = []
        all_probs = []
        sample_images = []
        sample_labels = []
        sample_preds = []
        
        with torch.no_grad():
            pbar = tqdm(dataloader, desc='Evaluating')
            
            for batch_idx, (images, labels) in enumerate(pbar):
                images = images.to(self.device)
                labels = labels.to(self.device)
                
                # Forward pass
                outputs = self.model(images)
                loss = criterion(outputs, labels)
                
                # Get predictions
                probs = torch.softmax(outputs, dim=1)
                _, predicted = outputs.max(1)
                
                # Statistics
                total_loss += loss.item()
                total += labels.size(0)
                correct += predicted.eq(labels).sum().item()
                
                # Store results
                all_preds.extend(predicted.cpu().numpy())
                all_labels.extend(labels.cpu().numpy())
                all_probs.extend(probs.cpu().numpy())
                
                # Store sample images for visualization (first batch only)
                if batch_idx == 0:
                    sample_images = images.cpu()
                    sample_labels = labels.cpu().numpy()
                    sample_preds = predicted.cpu().numpy()
                
                # Update progress
                acc = 100. * correct / total
                pbar.set_postfix({
                    'loss': total_loss / (batch_idx + 1),
                    'acc': acc
                })
        
        # Calculate final metrics
        avg_loss = total_loss / len(dataloader)
        accuracy = 100. * correct / total
        
        print(f"\n{'='*60}")
        print(f"Evaluation Results")
        print(f"{'='*60}")
        print(f"Average Loss: {avg_loss:.4f}")
        print(f"Accuracy: {accuracy:.2f}%")
        print(f"Correct: {correct}/{total}")
        print(f"{'='*60}\n")
        
        return accuracy, all_preds, all_labels, all_probs, sample_images, sample_labels, sample_preds
    
    def generate_report(self, y_true, y_pred, y_probs, class_names):
        """Generate comprehensive evaluation report"""
        
        print(f"\n{'='*60}")
        print("Generating Evaluation Report")
        print(f"{'='*60}\n")
        
        # Calculate metrics
        metrics = calculate_metrics(y_true, y_pred, class_names)
        print_metrics(metrics)
        
        # Save metrics to JSON
        metrics_path = self.output_dir / 'evaluation_metrics.json'
        save_metrics(metrics, str(metrics_path))
        
        # Plot confusion matrix
        cm_path = self.output_dir / 'confusion_matrix.png'
        plot_confusion_matrix(
            y_true, y_pred, class_names,
            save_path=str(cm_path),
            normalize=True
        )
        
        # Plot confusion matrix (non-normalized)
        cm_raw_path = self.output_dir / 'confusion_matrix_raw.png'
        plot_confusion_matrix(
            y_true, y_pred, class_names,
            save_path=str(cm_raw_path),
            normalize=False
        )
        
        # Calculate per-class accuracy
        self._plot_per_class_accuracy(metrics, class_names)
        
        # Find misclassified examples
        self._analyze_errors(y_true, y_pred, y_probs, class_names)
        
        print(f"\n✓ Evaluation report generated in: {self.output_dir}")
    
    def _plot_per_class_accuracy(self, metrics, class_names):
        """Plot per-class accuracy"""
        import matplotlib.pyplot as plt
        
        recalls = [metrics['per_class'][c]['recall'] for c in class_names]
        
        plt.figure(figsize=(12, 6))
        bars = plt.bar(class_names, recalls, color='skyblue', edgecolor='navy', linewidth=1.5)
        
        # Color bars by performance
        for i, bar in enumerate(bars):
            if recalls[i] >= 0.8:
                bar.set_color('green')
            elif recalls[i] >= 0.6:
                bar.set_color('yellow')
            else:
                bar.set_color('red')
            
            # Add value labels
            plt.text(bar.get_x() + bar.get_width()/2., recalls[i],
                    f'{recalls[i]:.2f}',
                    ha='center', va='bottom', fontsize=10, fontweight='bold')
        
        plt.xlabel('Class', fontsize=12, fontweight='bold')
        plt.ylabel('Recall (Accuracy)', fontsize=12, fontweight='bold')
        plt.title('Per-Class Recall/Accuracy', fontsize=14, fontweight='bold')
        plt.xticks(rotation=45, ha='right')
        plt.ylim([0, 1.1])
        plt.grid(True, alpha=0.3, axis='y')
        plt.tight_layout()
        
        save_path = self.output_dir / 'per_class_accuracy.png'
        plt.savefig(save_path, dpi=300, bbox_inches='tight')
        print(f"Per-class accuracy plot saved to: {save_path}")
        plt.close()
    
    def _analyze_errors(self, y_true, y_pred, y_probs, class_names):
        """Analyze misclassification errors"""
        
        # Find misclassified samples
        misclassified = []
        for i, (true, pred) in enumerate(zip(y_true, y_pred)):
            if true != pred:
                confidence = y_probs[i][pred]
                misclassified.append({
                    'index': i,
                    'true_class': class_names[true],
                    'pred_class': class_names[pred],
                    'confidence': float(confidence)
                })
        
        # Sort by confidence (most confident mistakes first)
        misclassified.sort(key=lambda x: x['confidence'], reverse=True)
        
        # Save error analysis
        error_path = self.output_dir / 'error_analysis.json'
        error_data = {
            'total_errors': len(misclassified),
            'error_rate': len(misclassified) / len(y_true),
            'top_errors': misclassified[:20]  # Top 20 most confident mistakes
        }
        
        with open(error_path, 'w') as f:
            json.dump(error_data, f, indent=2)
        
        print(f"\nError Analysis:")
        print(f"  Total Misclassified: {len(misclassified)}")
        print(f"  Error Rate: {error_data['error_rate']:.2%}")
        print(f"  Error analysis saved to: {error_path}")
        
        # Print top 5 most confident mistakes
        if misclassified:
            print(f"\n  Top 5 Most Confident Mistakes:")
            for i, error in enumerate(misclassified[:5], 1):
                print(f"    {i}. Predicted {error['pred_class']} (conf: {error['confidence']:.2%}), "
                      f"Actually {error['true_class']}")


def parse_args():
    """Parse command line arguments"""
    parser = argparse.ArgumentParser(description='Evaluate Cat Breed Classifier')
    
    # Model
    parser.add_argument('--checkpoint', type=str, required=True,
                        help='Path to model checkpoint')
    
    # Data
    parser.add_argument('--data_dir', type=str, required=True,
                        help='Path to test data directory')
    parser.add_argument('--batch_size', type=int, default=32,
                        help='Batch size for evaluation')
    parser.add_argument('--img_size', type=int, default=224,
                        help='Input image size')
    parser.add_argument('--num_workers', type=int, default=4,
                        help='Number of data loading workers')
    
    # Output
    parser.add_argument('--output_dir', type=str, default='backend/training/evaluation',
                        help='Directory to save evaluation results')
    parser.add_argument('--visualize', action='store_true',
                        help='Generate visualization of predictions')
    
    return parser.parse_args()


def main():
    """Main evaluation function"""
    args = parse_args()
    
    config = vars(args)
    
    # Load test dataset
    print("Loading test dataset...")
    test_dataset = CatBreedDataset(
        root_dir=args.data_dir,
        transform=get_val_transforms(args.img_size)
    )
    
    test_loader = torch.utils.data.DataLoader(
        test_dataset,
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.num_workers,
        pin_memory=True
    )
    
    class_names = test_dataset.classes
    num_classes = len(class_names)
    
    print(f"Test dataset loaded: {len(test_dataset)} images")
    print(f"Number of classes: {num_classes}")
    print(f"Classes: {class_names}")
    
    # Plot class distribution
    distribution = test_dataset.get_class_distribution()
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    plot_class_distribution(
        distribution,
        save_path=str(output_dir / 'test_class_distribution.png')
    )
    
    # Initialize evaluator
    evaluator = Evaluator(config)
    
    # Load model
    evaluator.load_model(args.checkpoint, num_classes, class_names)
    
    # Evaluate
    accuracy, y_pred, y_true, y_probs, sample_images, sample_labels, sample_preds = \
        evaluator.evaluate(test_loader, class_names)
    
    # Generate report
    evaluator.generate_report(y_true, y_pred, y_probs, class_names)
    
    # Visualize predictions
    if args.visualize and len(sample_images) > 0:
        print("\nGenerating prediction visualizations...")
        vis_path = output_dir / 'prediction_samples.png'
        visualize_predictions(
            sample_images,
            sample_labels,
            sample_preds,
            class_names,
            num_images=16,
            save_path=str(vis_path)
        )
    
    print(f"\n{'='*60}")
    print("Evaluation Completed Successfully!")
    print(f"{'='*60}")
    print(f"Final Accuracy: {accuracy:.2f}%")
    print(f"Results saved to: {args.output_dir}")
    print(f"{'='*60}\n")


if __name__ == '__main__':
    main()
